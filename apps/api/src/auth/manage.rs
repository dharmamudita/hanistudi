use super::{
    limit,
    tasks::{actor, generate::Attachment, uuid},
    Failure, Result, DOWN,
};
use argon2::{password_hash::SaltString, Argon2, PasswordHasher};
use axum::{
    extract::DefaultBodyLimit,
    http::{HeaderMap, StatusCode},
    routing::post,
    Json, Router,
};
use rand::rngs::OsRng;
use serde::Deserialize;
use serde_json::json;

pub(super) fn routes() -> Router {
    Router::new().route(
        "/api/v1/manage",
        post(save).layer(DefaultBodyLimit::max(4_400_000)),
    )
}
const BAD: Failure = Failure(StatusCode::UNPROCESSABLE_ENTITY);
const MISSING: Failure = Failure(StatusCode::NOT_FOUND);
#[derive(Deserialize)]
#[serde(tag = "action", rename_all = "lowercase", deny_unknown_fields)]
enum Change {
    Avatar {
        file: Option<Attachment>,
    },
    Preferences {
        difficulty: String,
        count: i32,
        target: i32,
        tasks: bool,
        grades: bool,
        messages: bool,
    },
    Notices {
        ids: Vec<String>,
    },
    Account {
        id: Option<String>,
        name: String,
        npm: String,
        enabled: bool,
        password: Option<String>,
    },
    System {
        max: i32,
        courses: Vec<String>,
        instructions: String,
        enabled: bool,
    },
    Note {
        id: String,
        note: String,
    },
}
fn account_error(err: sqlx::Error) -> Failure {
    if err
        .as_database_error()
        .is_some_and(|e| e.is_unique_violation())
    {
        Failure(StatusCode::CONFLICT)
    } else {
        err.into()
    }
}
async fn save(headers: HeaderMap, Json(change): Json<Change>) -> Result<StatusCode> {
    let (cfg, who, admin) = actor(&headers).await?;
    match change {
        Change::Avatar { file } => {
            limit(cfg, &cfg.digest(&format!("avatar:{who}")), 10).await?;
            let url = match file {
                Some(f) => Some(
                    f.image("hani-studi/avatars").await?[0]
                        .as_str()
                        .ok_or(BAD)?
                        .to_owned(),
                ),
                None => None,
            };
            sqlx::query("update public.profiles set avatar_url=$2 where id=$1::uuid")
                .bind(who)
                .bind(url)
                .persistent(false)
                .execute(&cfg.db)
                .await?;
        }
        Change::Preferences {
            difficulty,
            count,
            target,
            tasks,
            grades,
            messages,
        } if !admin => {
            if !matches!(difficulty.as_str(), "EASY" | "MEDIUM" | "HARD" | "MIXED")
                || !matches!(count, 5 | 10 | 15 | 20)
                || !(1..=50).contains(&target)
            {
                return Err(BAD);
            }
            let prefs = json!({"difficulty":difficulty,"count":count,"target":target,"tasks":tasks,"grades":grades,"messages":messages});
            let row=sqlx::query("update public.profiles set preferences=$2 where id=$1::uuid and $3 <= (select max_questions from hani_internal.study_config)").bind(who).bind(prefs).bind(count).persistent(false).execute(&cfg.db).await?;
            if row.rows_affected() != 1 {
                return Err(BAD);
            }
        }
        Change::Notices { ids } => {
            if ids.len() > 10 || !ids.iter().all(|id| uuid(id)) {
                return Err(BAD);
            }
            sqlx::query("update public.notifications set is_read=true where user_id=$1::uuid and id::text=any($2)").bind(who).bind(ids).persistent(false).execute(&cfg.db).await?;
        }
        Change::System {
            max,
            courses,
            instructions,
            enabled,
        } if admin => {
            if !matches!(max, 5 | 10 | 15 | 20)
                || instructions.chars().count() > 1200
                || courses.len() > 60
                || courses
                    .iter()
                    .any(|c| c.trim().is_empty() || c.chars().count() > 200)
            {
                return Err(BAD);
            }
            sqlx::query("update hani_internal.study_config set max_questions=$1,courses=$2,instructions=$3,generation_enabled=$4").bind(max).bind(json!(courses)).bind(instructions.trim()).bind(enabled).persistent(false).execute(&cfg.db).await?;
        }
        Change::Note { id, note } if admin => {
            if !uuid(&id) || note.chars().count() > 2000 {
                return Err(BAD);
            }
            let row=sqlx::query("update public.tasks set admin_note=nullif($2,'') where id=$1::uuid and submitted_at is not null").bind(id).bind(note.trim()).persistent(false).execute(&cfg.db).await?;
            if row.rows_affected() != 1 {
                return Err(MISSING);
            }
        }
        Change::Account {
            id,
            name,
            npm,
            enabled,
            password,
        } if admin => {
            let name = name.trim();
            if id.as_ref().is_some_and(|i| !uuid(i))
                || name.is_empty()
                || name.chars().count() > 80
                || name.chars().any(char::is_control)
                || npm.is_empty()
                || npm.len() > 32
                || !npm.bytes().all(|c| c.is_ascii_digit())
            {
                return Err(BAD);
            }
            limit(cfg, &cfg.digest(&format!("accounts:{who}")), 50).await?;
            let hash = if let Some(secret) = password {
                if secret.trim().is_empty() || secret.chars().count() < 8 || secret.len() > 128 {
                    return Err(BAD);
                }
                Some(
                    tokio::task::spawn_blocking(move || {
                        Argon2::default()
                            .hash_password(secret.as_bytes(), &SaltString::generate(&mut OsRng))
                            .map(|v| v.to_string())
                    })
                    .await
                    .map_err(|_| DOWN)?
                    .map_err(|_| DOWN)?,
                )
            } else {
                None
            };
            let mut tx = cfg.db.begin().await?;
            let (profile, previous) = if let Some(id) = id {
                let old: String = sqlx::query_scalar(
                    "select npm from public.profiles where id=$1::uuid and role='USER' for update",
                )
                .bind(&id)
                .persistent(false)
                .fetch_optional(&mut *tx)
                .await?
                .ok_or(MISSING)?;
                sqlx::query(
                    "update public.profiles set full_name=$2,npm=$3,is_active=$4 where id=$1::uuid",
                )
                .bind(&id)
                .bind(name)
                .bind(&npm)
                .bind(enabled)
                .persistent(false)
                .execute(&mut *tx)
                .await
                .map_err(account_error)?;
                (id, old)
            } else {
                if hash.is_none() {
                    return Err(BAD);
                }
                let new_id:String=sqlx::query_scalar("insert into public.profiles(full_name,npm,is_active) values($1,$2,$3) returning id::text").bind(name).bind(&npm).bind(enabled).persistent(false).fetch_one(&mut *tx).await.map_err(account_error)?;
                (new_id, String::new())
            };
            if let Some(ref value) = hash {
                sqlx::query("insert into hani_internal.credentials(profile_id,identifier,password_hash) values($1::uuid,$2,$3) on conflict(profile_id) do update set identifier=excluded.identifier,password_hash=excluded.password_hash").bind(&profile).bind(&npm).bind(value).persistent(false).execute(&mut *tx).await.map_err(account_error)?;
            } else {
                sqlx::query(
                    "update hani_internal.credentials set identifier=$2 where profile_id=$1::uuid",
                )
                .bind(&profile)
                .bind(&npm)
                .persistent(false)
                .execute(&mut *tx)
                .await
                .map_err(account_error)?;
            }
            if !enabled || previous != npm || hash.is_some() {
                sqlx::query("delete from hani_internal.sessions where profile_id=$1::uuid")
                    .bind(&profile)
                    .persistent(false)
                    .execute(&mut *tx)
                    .await?;
            }
            sqlx::query("insert into public.activity_logs(user_id,activity_type,description) values($1::uuid,'ACCOUNT_CHANGE',$2)").bind(profile).bind(format!("Pengelola {who} · aktif={enabled} · NPM berubah={} · kata sandi diatur={}",previous!=npm,hash.is_some())).persistent(false).execute(&mut *tx).await?;
            tx.commit().await?;
        }
        _ => return Err(Failure(StatusCode::FORBIDDEN)),
    }
    Ok(StatusCode::NO_CONTENT)
}
