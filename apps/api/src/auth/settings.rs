use super::{config, limit, token, Failure, Result, DOWN, INVALID};
use argon2::{password_hash::SaltString, Argon2, PasswordHash, PasswordHasher, PasswordVerifier};
use axum::{
    http::{header, HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use rand::rngs::OsRng;
use serde::Deserialize;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Profile {
    name: String,
    program: Option<String>,
}

fn valid_text(value: &str, max: usize) -> bool {
    value.chars().count() <= max && !value.chars().any(char::is_control)
}

pub(super) async fn profile(headers: HeaderMap, Json(input): Json<Profile>) -> Result<StatusCode> {
    let session = token(&headers).ok_or(INVALID)?;
    let name = input.name.trim();
    let program = input.program.as_deref().unwrap_or("").trim();
    if name.is_empty() || !valid_text(name, 80) || !valid_text(program, 160) {
        return Err(Failure(StatusCode::UNPROCESSABLE_ENTITY));
    }
    let cfg = config()?;
    let updated = sqlx::query(
        "UPDATE public.profiles p SET full_name=$2,
            study_program=CASE WHEN p.role='USER' THEN NULLIF($3,'') ELSE p.study_program END
         FROM hani_internal.sessions s
         WHERE s.digest=$1 AND s.profile_id=p.id AND p.is_active AND s.expires_at>now()",
    )
    .bind(cfg.digest(session))
    .bind(name)
    .bind(program)
    .persistent(false)
    .execute(&cfg.db)
    .await?;
    if updated.rows_affected() == 0 {
        return Err(INVALID);
    }
    Ok(StatusCode::NO_CONTENT)
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub(super) struct Password {
    current_password: String,
    new_password: String,
}

pub(super) async fn password(headers: HeaderMap, Json(input): Json<Password>) -> Result<Response> {
    let session = token(&headers).ok_or(INVALID)?;
    if input.current_password.is_empty()
        || input.current_password.len() > 128
        || input.new_password.chars().count() < 8
        || input.new_password.len() > 128
        || input.new_password.trim().is_empty()
        || input.new_password == input.current_password
    {
        return Err(Failure(StatusCode::UNPROCESSABLE_ENTITY));
    }
    let cfg = config()?;
    let digest = cfg.digest(session);
    let (id, previous): (String, String) = sqlx::query_as(
        "SELECT c.profile_id::text,c.password_hash FROM hani_internal.sessions s
         JOIN hani_internal.credentials c USING(profile_id)
         JOIN public.profiles p ON p.id=s.profile_id AND p.is_active
         WHERE s.digest=$1 AND s.expires_at>now()",
    )
    .bind(&digest)
    .persistent(false)
    .fetch_optional(&cfg.db)
    .await?
    .ok_or(INVALID)?;
    let bucket = cfg.digest(&format!("password:{id}"));
    limit(cfg, &bucket, 6).await?;
    let (previous, hash) = tokio::task::spawn_blocking(move || {
        let argon = Argon2::default();
        let parsed = PasswordHash::new(&previous).map_err(|_| DOWN)?;
        argon
            .verify_password(input.current_password.as_bytes(), &parsed)
            .map_err(|_| Failure(StatusCode::FORBIDDEN))?;
        let hash = argon
            .hash_password(
                input.new_password.as_bytes(),
                &SaltString::generate(&mut OsRng),
            )
            .map_err(|_| DOWN)?
            .to_string();
        Ok::<_, Failure>((previous, hash))
    })
    .await
    .map_err(|_| DOWN)??;

    // Recheck the session and prior hash after the expensive password verification.
    let mut tx = cfg.db.begin().await?;
    sqlx::query("SELECT id FROM public.profiles WHERE id=$1::uuid FOR UPDATE")
        .bind(&id)
        .persistent(false)
        .fetch_optional(&mut *tx)
        .await?
        .ok_or(INVALID)?;
    let result = sqlx::query(
        "UPDATE hani_internal.credentials c SET password_hash=$1
         FROM hani_internal.sessions s JOIN public.profiles p ON p.id=s.profile_id
         WHERE c.profile_id=$2::uuid AND c.password_hash=$3 AND s.digest=$4
           AND s.profile_id=c.profile_id AND p.is_active AND s.expires_at>now()",
    )
    .bind(hash)
    .bind(&id)
    .bind(previous)
    .bind(digest)
    .persistent(false)
    .execute(&mut *tx)
    .await?;
    if result.rows_affected() != 1 {
        return Err(INVALID);
    }
    sqlx::query("DELETE FROM hani_internal.sessions WHERE profile_id=$1::uuid")
        .bind(id)
        .persistent(false)
        .execute(&mut *tx)
        .await?;
    sqlx::query("DELETE FROM hani_internal.login_limits WHERE bucket=$1")
        .bind(bucket)
        .persistent(false)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok((
        [(header::SET_COOKIE, cfg.cookie("", 0))],
        StatusCode::NO_CONTENT,
    )
        .into_response())
}
