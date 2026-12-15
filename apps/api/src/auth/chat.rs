use super::{
    limit,
    tasks::{actor, generate::Attachment, uuid},
    Config, Failure, Result,
};
use axum::{
    extract::{DefaultBodyLimit, Query},
    http::{HeaderMap, StatusCode},
    routing::get,
    Json, Router,
};
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use serde::Deserialize;
use serde_json::{json, Value};

const BAD: Failure = Failure(StatusCode::UNPROCESSABLE_ENTITY);
const MISSING: Failure = Failure(StatusCode::NOT_FOUND);

pub(super) fn routes() -> Router {
    Router::new().route(
        "/api/v1/chat",
        get(load)
            .post(send)
            .patch(read)
            .layer(DefaultBodyLimit::max(4_400_000)),
    )
}

fn topic(cfg: &Config, who: &str) -> String {
    format!("chat-{}", hex::encode(cfg.digest(&format!("chat:{who}"))))
}

fn public_key(key: &str) -> bool {
    if key.starts_with("sb_publishable_") {
        return true;
    }
    let Some(payload) = key.split('.').nth(1) else {
        return false;
    };
    URL_SAFE_NO_PAD
        .decode(payload)
        .ok()
        .and_then(|v| serde_json::from_slice::<Value>(&v).ok())
        .is_some_and(|v| v["role"] == "anon")
}
fn subscription(cfg: &Config, who: &str) -> Option<Value> {
    let key = std::env::var("SUPABASE_ANON_KEY").ok()?;
    let url = std::env::var("SUPABASE_URL").ok()?;
    if !public_key(&key)
        || !url.starts_with("https://")
        || !url.trim_end_matches('/').ends_with(".supabase.co")
    {
        return None;
    }
    Some(json!({"key":key,"url":url.trim_end_matches('/'),"topic":topic(cfg,who)}))
}
async fn notify(cfg: &Config, student: &str) {
    if sqlx::query("select hani_internal.chat_changed($1,$2)")
        .bind(topic(cfg, student))
        .bind(topic(cfg, "admin"))
        .persistent(false)
        .execute(&cfg.db)
        .await
        .is_err()
    {
        eprintln!("Sinyal chat tertunda. Sinkronisasi berkala tetap aktif.");
    }
}
fn target(user: &str, admin: bool, student: Option<&str>) -> Result<String> {
    match (admin, student) {
        (true, Some(id)) if uuid(id) => Ok(id.to_ascii_lowercase()),
        (false, None) => Ok(user.to_owned()),
        _ => Err(BAD),
    }
}
#[derive(Default, Deserialize)]
#[serde(default, deny_unknown_fields)]
struct Filter {
    view: String,
    student: Option<String>,
    before: Option<String>,
    q: String,
    unread: bool,
    page: u32,
}

async fn load(headers: HeaderMap, Query(f): Query<Filter>) -> Result<Json<Value>> {
    let (cfg, user, admin) = actor(&headers).await?;
    if f.q.chars().count() > 100 || f.before.as_deref().is_some_and(|id| !uuid(id)) {
        return Err(BAD);
    }
    let mut data = match f.view.as_str() {
        "badge" => json!({}),
        "inbox" if admin => {
            sqlx::query_scalar(include_str!("inbox.sql"))
                .bind(f.q.trim())
                .bind(f.unread)
                .bind(i64::from(f.page.max(1) - 1) * 20)
                .persistent(false)
                .fetch_one(&cfg.db)
                .await?
        }
        "thread" => {
            let student = target(&user, admin, f.student.as_deref())?;
            sqlx::query_scalar(include_str!("thread.sql"))
                .bind(student)
                .bind(admin)
                .bind(f.before)
                .persistent(false)
                .fetch_optional(&cfg.db)
                .await?
                .ok_or(MISSING)?
        }
        _ => return Err(BAD),
    };
    let count:i64=sqlx::query_scalar("select count(*) from public.messages m join public.conversations c on c.id=m.conversation_id where m.read_at is null and
 (($2 and m.sender_id=c.user_id) or (not $2 and c.user_id=$1::uuid and m.sender_id<>c.user_id))")
 .bind(&user).bind(admin).persistent(false).fetch_one(&cfg.db).await?;
    data["unread"] = json!(count);
    if !admin && f.view == "badge" && count > 0 {
        let enabled: bool = sqlx::query_scalar(
            "select (preferences->>'messages')::boolean from public.profiles where id=$1::uuid",
        )
        .bind(&user)
        .persistent(false)
        .fetch_one(&cfg.db)
        .await?;
        if !enabled {
            data["unread"] = json!(0)
        }
    }
    data["live"] = json!(subscription(cfg, if admin { "admin" } else { &user }));
    Ok(Json(data))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Message {
    student: Option<String>,
    request: String,
    text: String,
    file: Option<Attachment>,
}
async fn send(headers: HeaderMap, Json(input): Json<Message>) -> Result<Json<Value>> {
    let (cfg, user, admin) = actor(&headers).await?;
    let student = target(&user, admin, input.student.as_deref())?;
    let text = input.text.trim();
    if !uuid(&input.request)
        || (input.file.is_none() && text.is_empty())
        || input.text.chars().count() > 4000
    {
        return Err(BAD);
    }
    let allowed:bool=sqlx::query_scalar("select exists(select 1 from public.profiles where id=$1::uuid and role='USER' and is_active)").bind(&student).persistent(false).fetch_one(&cfg.db).await?;
    if !allowed {
        return Err(MISSING);
    }
    limit(cfg, &cfg.digest(&format!("message:{user}")), 180).await?;
    let saved:bool=sqlx::query_scalar("select exists(select 1 from public.messages m join public.conversations c on c.id=m.conversation_id where m.id=$1::uuid and m.sender_id=$2::uuid and c.user_id=$3::uuid)").bind(&input.request).bind(&user).bind(&student).persistent(false).fetch_one(&cfg.db).await?;
    if !saved {
        let photo = match input.file {
            Some(file) => {
                limit(cfg, &cfg.digest(&format!("chat-photo:{user}")), 20).await?;
                Some(
                    file.image("hani-studi/chat").await?[0]
                        .as_str()
                        .ok_or(BAD)?
                        .to_owned(),
                )
            }
            None => None,
        };
        let inserted=sqlx::query("WITH room AS (
 INSERT INTO public.conversations(user_id) VALUES($1::uuid) ON CONFLICT(user_id) DO UPDATE SET updated_at=now() RETURNING id)
 INSERT INTO public.messages(id,conversation_id,sender_id,content,attachment_url,created_at)
 SELECT $2::uuid,id,$3::uuid,$4,$5,clock_timestamp() FROM room ON CONFLICT(id) DO NOTHING")
 .bind(&student).bind(&input.request).bind(user).bind(text).bind(photo).persistent(false).execute(&cfg.db).await?;
        if inserted.rows_affected() != 1 {
            return Err(Failure(StatusCode::CONFLICT));
        }
        notify(cfg, &student).await;
    }
    Ok(Json(json!({"id":input.request})))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Seen {
    student: Option<String>,
    through: Option<String>,
}
async fn read(headers: HeaderMap, Json(input): Json<Seen>) -> Result<StatusCode> {
    let (cfg, user, admin) = actor(&headers).await?;
    if let Some(id) = input.through {
        let student = target(&user, admin, input.student.as_deref())?;
        if !uuid(&id) {
            return Err(BAD);
        }
        let updated=sqlx::query("UPDATE public.messages m set read_at=now() FROM public.conversations c JOIN public.messages last ON last.conversation_id=c.id
 WHERE c.user_id=$1::uuid and last.id=$2::uuid and m.conversation_id=c.id and m.read_at is null
 and (m.sender_id=c.user_id)=$3 and (m.created_at,m.id)<=(last.created_at,last.id)")
 .bind(&student).bind(id).bind(admin).persistent(false).execute(&cfg.db).await?;
        if updated.rows_affected() > 0 {
            notify(cfg, &student).await
        }
    } else {
        sqlx::query("update public.profiles set chat_seen_at=now() where id=$1::uuid and (chat_seen_at is null or chat_seen_at<now()-interval '15 seconds')").bind(user).persistent(false).execute(&cfg.db).await?;
    }
    Ok(StatusCode::NO_CONTENT)
}

#[cfg(test)]
mod tests {
    #[test]
    fn reject_private_keys() {
        assert!(!super::public_key("sb_secret_test"));
        assert!(!super::public_key("invalid"));
        assert!(super::public_key("sb_publishable_test"));
    }
}
