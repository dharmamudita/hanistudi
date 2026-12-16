mod chat;
mod manage;
mod settings;
pub(crate) mod tasks;
use argon2::{Argon2, PasswordHash, PasswordVerifier};
use axum::{
    extract::{DefaultBodyLimit, Query, Request},
    http::{header, HeaderMap, StatusCode},
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::{get, patch, post},
    Json, Router,
};
use hmac::{Hmac, Mac};
use rand::{rngs::OsRng, RngCore};
use serde::Deserialize;
use serde_json::{json, Value};
use sha2::Sha256;
use sqlx::PgPool;
use std::sync::OnceLock;

type Result<T> = std::result::Result<T, Failure>;
struct Failure(StatusCode);
const INVALID: Failure = Failure(StatusCode::UNAUTHORIZED);
const DOWN: Failure = Failure(StatusCode::SERVICE_UNAVAILABLE);
impl IntoResponse for Failure {
    fn into_response(self) -> Response {
        (self.0, Json(json!({"status": self.0.as_u16()}))).into_response()
    }
}
impl From<sqlx::Error> for Failure {
    fn from(error: sqlx::Error) -> Self {
        let category = match &error {
            sqlx::Error::PoolTimedOut => "pool_timeout",
            sqlx::Error::Io(_) => "network_io",
            sqlx::Error::Tls(_) => "tls",
            sqlx::Error::Configuration(_) => "configuration",
            sqlx::Error::Database(_) => "database",
            _ => "other",
        };
        eprintln!(
            "PostgreSQL auth: category={category}, sqlstate={:?}",
            error.as_database_error().and_then(|e| e.code())
        );
        DOWN
    }
}

struct Config {
    db: PgPool,
    secret: String,
    secure: bool,
}
fn config() -> Result<&'static Config> {
    static CONFIG: OnceLock<Option<Config>> = OnceLock::new();
    CONFIG
        .get_or_init(|| {
            let secret = std::env::var("SESSION_SECRET").map_err(|_| {
                eprintln!("Auth configuration: SESSION_SECRET missing or invalid Unicode");
            }).ok()?;
            if secret.len() < 32 {
                eprintln!("Auth configuration: SESSION_SECRET must contain at least 32 bytes");
                return None;
            }
            let url = std::env::var("DATABASE_URL").map_err(|_| {
                eprintln!("Auth configuration: DATABASE_URL missing or invalid Unicode");
            }).ok()?;
            let db = crate::database::pool(&url).map_err(|_| {
                eprintln!("Auth configuration: DATABASE_URL could not be parsed; check its format and surrounding quotes");
            }).ok()?;
            let secure = std::env::var_os("VERCEL").is_some()
                || !matches!(
                    std::env::var("NEXT_PUBLIC_APP_URL").as_deref(),
                    Ok("http://localhost:3000" | "http://127.0.0.1:3000")
                );
            Some(Config { db, secret, secure })
        })
        .as_ref()
        .ok_or(DOWN)
}
impl Config {
    fn digest(&self, value: &str) -> Vec<u8> {
        let mut mac = Hmac::<Sha256>::new_from_slice(self.secret.as_bytes()).expect("HMAC key");
        mac.update(value.as_bytes());
        mac.finalize().into_bytes().to_vec()
    }
    fn cookie(&self, value: &str, seconds: u32) -> String {
        format!(
            "hani_session={value}; Path=/; HttpOnly; SameSite=Lax; Max-Age={seconds}{}",
            if self.secure { "; Secure" } else { "" }
        )
    }
}

fn token(headers: &HeaderMap) -> Option<&str> {
    headers
        .get(header::COOKIE)?
        .to_str()
        .ok()?
        .split(';')
        .find_map(|c| c.trim().strip_prefix("hani_session="))
        .filter(|v| v.len() == 64 && v.bytes().all(|b| b.is_ascii_hexdigit()))
}

async fn guard(req: Request, next: Next) -> Response {
    let headers = req.headers();
    let cross = headers
        .get("sec-fetch-site")
        .is_some_and(|s| s != "same-origin" && s != "none");
    let mut result = if cross
        || (matches!(req.method().as_str(), "POST" | "PATCH")
            && !headers.get("x-hani-request").is_some_and(|v| v == "1"))
    {
        Failure(StatusCode::FORBIDDEN).into_response()
    } else {
        next.run(req).await
    };
    result
        .headers_mut()
        .insert(header::CACHE_CONTROL, "private, no-store".parse().unwrap());
    result
}

pub fn routes() -> Router {
    Router::new()
        .route("/api/v1/auth/login", post(user_login))
        .route("/api/v1/auth/admin/login", post(admin_login))
        .route("/api/v1/auth/me", get(me))
        .route("/api/v1/auth/logout", post(logout))
        .route("/api/v1/users/me", patch(settings::profile))
        .route("/api/v1/users/me/password", patch(settings::password))
        .layer(DefaultBodyLimit::max(2048))
        .merge(tasks::routes())
        .merge(chat::routes())
        .merge(manage::routes())
        .layer(middleware::from_fn(guard))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Credentials {
    identifier: String,
    password: String,
}
async fn user_login(headers: HeaderMap, Json(input): Json<Credentials>) -> Result<Response> {
    login(headers, input, "USER").await
}
async fn admin_login(headers: HeaderMap, Json(input): Json<Credentials>) -> Result<Response> {
    login(headers, input, "ADMIN").await
}

async fn limit(cfg: &Config, key: &[u8], max: i32) -> Result<()> {
    let hits:i32=sqlx::query_scalar("INSERT INTO hani_internal.login_limits AS l(bucket,attempts,reset_at)
 VALUES($1,1,now()+interval '10 minutes') ON CONFLICT(bucket) DO UPDATE SET
 attempts=CASE WHEN l.reset_at<=now() THEN 1 ELSE l.attempts+1 END,
 reset_at=CASE WHEN l.reset_at<=now() THEN excluded.reset_at ELSE l.reset_at END RETURNING attempts")
 .bind(key).persistent(false).fetch_one(&cfg.db).await?;
    if hits > max {
        return Err(Failure(StatusCode::TOO_MANY_REQUESTS));
    }
    Ok(())
}

async fn login(headers: HeaderMap, input: Credentials, role: &'static str) -> Result<Response> {
    let id = input.identifier.trim();
    if !(1..=32).contains(&id.len())
        || !id.bytes().all(|b| b.is_ascii_digit())
        || !(1..=128).contains(&input.password.len())
    {
        return Err(INVALID);
    }
    let cfg = config()?;
    let bucket = cfg.digest(&format!("login:{role}:{id}"));
    let ip = if std::env::var_os("VERCEL").is_some() {
        headers
            .get("x-vercel-forwarded-for")
            .and_then(|s| s.to_str().ok())
            .unwrap_or("unknown")
    } else {
        "local"
    };
    limit(cfg, &cfg.digest(&format!("source:{ip}")), 60).await?;
    limit(cfg, &bucket, 8).await?;
    let account: Option<(String, String)> = sqlx::query_as(
        "SELECT p.id::text,c.password_hash
 FROM hani_internal.credentials c JOIN public.profiles p ON p.id=c.profile_id
 WHERE c.identifier=$1 AND p.role::text=$2 AND p.is_active AND ($2='ADMIN' OR p.npm=$1)",
    )
    .bind(id)
    .bind(role)
    .persistent(false)
    .fetch_optional(&cfg.db)
    .await?;
    let (pid,verified_hash)=tokio::task::spawn_blocking(move||{
 let dummy="$argon2id$v=19$m=19456,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
 let hash=account.as_ref().map_or(dummy,|(_,hash)|hash.as_str());
 let parsed=PasswordHash::new(hash).ok()?;
 Argon2::default().verify_password(input.password.as_bytes(),&parsed).ok()?;
 account
 }).await.map_err(|_|DOWN)?.ok_or(INVALID)?;
    let mut random = [0u8; 32];
    OsRng.fill_bytes(&mut random);
    let session = hex::encode(random);
    let old = token(&headers).map(|t| cfg.digest(t));
    let mut tx = cfg.db.begin().await?;
    // Account edits and password changes take this same lock before credentials.
    // Recheck identity in a fresh statement after any pending edit has committed.
    sqlx::query("SELECT id FROM public.profiles WHERE id=$1::uuid FOR UPDATE")
        .bind(&pid)
        .persistent(false)
        .fetch_optional(&mut *tx)
        .await?
        .ok_or(INVALID)?;
    let result = sqlx::query(include_str!("auth/login.sql"))
        .bind(old)
        .bind(bucket)
        .bind(pid)
        .bind(cfg.digest(&session))
        .bind(verified_hash)
        .bind(id)
        .bind(role)
        .persistent(false)
        .execute(&mut *tx)
        .await?;
    if result.rows_affected() != 1 {
        return Err(INVALID);
    }
    tx.commit().await?;
    Ok((
        [(header::SET_COOKIE, cfg.cookie(&session, 43200))],
        Json(json!({"role":role})),
    )
        .into_response())
}

async fn logout(headers: HeaderMap) -> Result<Response> {
    let cfg = config()?;
    if let Some(t) = token(&headers) {
        sqlx::query("DELETE FROM hani_internal.sessions WHERE digest=$1")
            .bind(cfg.digest(t))
            .persistent(false)
            .execute(&cfg.db)
            .await?;
    }
    Ok((
        [(header::SET_COOKIE, cfg.cookie("", 0))],
        StatusCode::NO_CONTENT,
    )
        .into_response())
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct Filters {
    view: String,
    student: String,
    q: String,
    status: String,
    min: Option<i32>,
    max: Option<i32>,
    from: String,
    until: String,
    days: i32,
    page: u32,
}

async fn me(headers: HeaderMap, Query(filters): Query<Filters>) -> Result<Json<Value>> {
    let t = token(&headers).ok_or(INVALID)?;
    let cfg = config()?;
    if filters.q.chars().count() > 100
        || filters.min.is_some_and(|n| !(0..=100).contains(&n))
        || filters.max.is_some_and(|n| !(0..=100).contains(&n))
        || [&filters.from, &filters.until].iter().any(|s| {
            !s.is_empty() && (s.len() != 10 || !s.bytes().all(|b| b.is_ascii_digit() || b == b'-'))
        })
        || filters.student.len() > 36
        || filters.status.len() > 32
        || filters.view.len() > 16
        || !matches!(filters.days, -1 | 0 | 1 | 7 | 30)
    {
        return Err(Failure(StatusCode::BAD_REQUEST));
    }
    tasks::expire(cfg).await?;
    let profile: Value = sqlx::query_scalar(include_str!("session.sql"))
        .bind(cfg.digest(t))
        .bind(filters.view)
        .bind(filters.q.trim())
        .bind(filters.status)
        .bind(filters.days)
        .bind(i64::from(filters.page.max(1)))
        .bind(filters.student)
        .bind(filters.min)
        .bind(filters.max)
        .bind(filters.from)
        .bind(filters.until)
        .persistent(false)
        .fetch_optional(&cfg.db)
        .await?
        .ok_or(INVALID)?;
    Ok(Json(profile))
}
