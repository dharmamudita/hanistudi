pub(super) mod generate;
pub(crate) mod grading;
mod scoring;
use super::{config, limit, token, Config, Failure, Result, INVALID};
use axum::{
    extract::{DefaultBodyLimit, Path},
    http::{HeaderMap, StatusCode},
    routing::{get, post},
    Json, Router,
};
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::BTreeMap;

const INVALID_INPUT: Failure = Failure(StatusCode::UNPROCESSABLE_ENTITY);
const MISSING: Failure = Failure(StatusCode::NOT_FOUND);
const CLOSED: Failure = Failure(StatusCode::GONE);
const CONFLICT: Failure = Failure(StatusCode::CONFLICT);

pub(super) fn routes() -> Router {
    Router::new()
        .route(
            "/api/v1/jobs/grading",
            get(grading::ready).post(grading::scheduled),
        )
        .route(
            "/api/v1/tasks/{id}/evaluation",
            get(grading::detail).post(grading::start),
        )
        .route(
            "/api/v1/tasks/{id}/evidence",
            post(evidence).layer(DefaultBodyLimit::max(4_400_000)),
        )
        .route(
            "/api/v1/tasks",
            post(create).layer(DefaultBodyLimit::max(4_400_000)),
        )
        .route(
            "/api/v1/tasks/{id}",
            get(work)
                .patch(save)
                .post(submit)
                .layer(DefaultBodyLimit::max(512_000)),
        )
}
async fn student(headers: &HeaderMap) -> Result<(&'static Config, String)> {
    let (cfg, id, admin) = actor(headers).await?;
    if admin {
        return Err(Failure(StatusCode::FORBIDDEN));
    }
    Ok((cfg, id))
}
pub(super) async fn actor(headers: &HeaderMap) -> Result<(&'static Config, String, bool)> {
    let session = token(headers).ok_or(INVALID)?;
    let cfg = config()?;
    let (id, role): (String, String) = sqlx::query_as(
        "SELECT p.id::text,p.role::text FROM hani_internal.sessions s JOIN public.profiles p
 ON p.id=s.profile_id WHERE s.digest=$1 AND s.expires_at>now() AND p.is_active",
    )
    .bind(cfg.digest(session))
    .persistent(false)
    .fetch_optional(&cfg.db)
    .await?
    .ok_or(INVALID)?;
    Ok((cfg, id, role == "ADMIN"))
}

pub(super) async fn expire(cfg: &Config) -> Result<()> {
    sqlx::query("SELECT hani_internal.finish_expired() WHERE EXISTS (SELECT 1 FROM public.tasks WHERE status='IN_PROGRESS' AND deadline_at<=now())")
 .persistent(false).execute(&cfg.db).await?;
    Ok(())
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Exercise {
    course: String,
    topic: String,
    description: String,
    difficulty: String,
    count: i32,
    file: Option<generate::Attachment>,
    request: String,
}
pub(super) fn uuid(s: &str) -> bool {
    s.len() == 36
        && s.bytes().enumerate().all(|(i, b)| {
            if matches!(i, 8 | 13 | 18 | 23) {
                b == b'-'
            } else {
                b.is_ascii_hexdigit()
            }
        })
}
async fn create(headers: HeaderMap, Json(input): Json<Exercise>) -> Result<Json<Value>> {
    let (cfg, user) = student(&headers).await?;
    if !uuid(&input.request)
        || !(1..=200).contains(&input.course.trim().chars().count())
        || !(1..=250).contains(&input.topic.trim().chars().count())
        || input.description.chars().count() > 12000
        || (input.description.trim().chars().count() < 30 && input.file.is_none())
        || !matches!(input.count, 5 | 10 | 15 | 20)
        || !matches!(
            input.difficulty.as_str(),
            "EASY" | "MEDIUM" | "HARD" | "MIXED"
        )
    {
        return Err(INVALID_INPUT);
    }
    if let Some(file) = &input.file {
        file.validate()?
    }
    let existing: Option<String> = sqlx::query_scalar(
        "SELECT id::text FROM public.tasks WHERE user_id=$1::uuid AND id=$2::uuid",
    )
    .bind(&user)
    .bind(&input.request)
    .persistent(false)
    .fetch_optional(&cfg.db)
    .await?;
    if let Some(id) = existing {
        return Ok(Json(json!({"id":id})));
    }
    let (max, enabled, instructions): (i32, bool, String) = sqlx::query_as(
        "select max_questions,generation_enabled,instructions from hani_internal.study_config",
    )
    .persistent(false)
    .fetch_one(&cfg.db)
    .await?;
    if !enabled {
        return Err(Failure(StatusCode::LOCKED));
    }
    if input.count > max {
        return Err(INVALID_INPUT);
    }
    limit(cfg, &cfg.digest(&format!("generate:{user}")), 8).await?;
    let (questions, urls) = generate::generate(&input, &instructions).await?;
    let (_, owner) = student(&headers).await?;
    if owner != user {
        return Err(INVALID);
    }
    let rows:Vec<_>=questions.into_iter().enumerate().map(|(i,q)|json!({
 "position":i+1,"text":q.text,"kind":q.kind,"options":q.options,"answer":q.answer,"rubric":q.rubric
 })).collect();
    // One statement creates the exercise, all private keys and the initial answer draft atomically.
    let id:Option<String>=sqlx::query_scalar(
 "WITH task AS (
   INSERT INTO public.tasks(id,user_id,course_name,topic,study_description,difficulty,question_count,material_urls,status,started_at,deadline_at)
   VALUES($1::uuid,$2::uuid,$3,$4,$5,$6,$7,$8,'IN_PROGRESS',now(),now()+interval '120 minutes')
   ON CONFLICT(id) DO NOTHING RETURNING id,user_id
 ), questions AS (
   INSERT INTO public.questions(task_id,position,question_text,question_type,options,correct_answer,rubric,points)
   SELECT t.id,q.position,q.text,q.kind,q.options,q.answer,q.rubric,100::numeric/$7
   FROM task t CROSS JOIN jsonb_to_recordset($9) AS q(position int,text text,kind text,options jsonb,answer jsonb,rubric jsonb)
 ) INSERT INTO public.submissions(task_id,user_id) SELECT id,user_id FROM task RETURNING task_id::text")
 .bind(&input.request).bind(user).bind(input.course.trim()).bind(input.topic.trim()).bind(input.description.trim())
 .bind(input.difficulty).bind(input.count).bind(urls).bind(json!(rows)).persistent(false).fetch_optional(&cfg.db).await?;
    Ok(Json(json!({"id":id.ok_or(CONFLICT)?})))
}

async fn work(headers: HeaderMap, Path(id): Path<String>) -> Result<Json<Value>> {
    let (cfg, user) = student(&headers).await?;
    if !uuid(&id) {
        return Err(MISSING);
    }
    expire(cfg).await?;
    let data:Value=sqlx::query_scalar(
 "SELECT jsonb_build_object('course',t.course_name,'topic',t.topic,'status',t.status,'deadline',t.deadline_at,
 'serverTime',clock_timestamp(),'submitted',t.submitted_at,'answers',s.answers,'revision',s.revision,'hasEvidence',jsonb_array_length(s.evidence_urls)>0,
 'questions',(SELECT jsonb_agg(jsonb_build_object('id',q.id,'text',q.question_text,'kind',q.question_type,
 'options',q.options) ORDER BY q.position) FROM public.questions q WHERE q.task_id=t.id))
 FROM public.tasks t JOIN public.submissions s ON s.task_id=t.id WHERE t.id=$1::uuid AND t.user_id=$2::uuid AND t.started_at IS NOT NULL")
 .bind(id).bind(user).persistent(false).fetch_optional(&cfg.db).await?.ok_or(MISSING)?;
    Ok(Json(data))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Draft {
    revision: i32,
    answers: BTreeMap<String, String>,
}
async fn evidence(
    headers: HeaderMap,
    Path(id): Path<String>,
    Json(file): Json<generate::Attachment>,
) -> Result<Json<Value>> {
    let (cfg, user) = student(&headers).await?;
    if !uuid(&id) {
        return Err(MISSING);
    }
    limit(cfg, &cfg.digest(&format!("evidence:{user}")), 8).await?;
    let mut tx = cfg.db.begin().await?;
    let ready:Option<bool>=sqlx::query_scalar("select status='PENDING_GRADING' and grading_started_at is null and evidence_urls='[]' from public.submissions where task_id=$1::uuid and user_id=$2::uuid for update")
 .bind(&id).bind(&user).persistent(false).fetch_optional(&mut *tx).await?;
    if !ready.ok_or(MISSING)? {
        return Err(CONFLICT);
    }
    let urls = file.image("hani-studi/evidence").await?;
    let update=sqlx::query("update public.submissions set evidence_urls=$3,updated_at=now() where task_id=$1::uuid and user_id=$2::uuid and status='PENDING_GRADING' and grading_started_at is null and evidence_urls='[]'")
 .bind(id).bind(user).bind(urls).persistent(false).execute(&mut *tx).await?;
    if update.rows_affected() != 1 {
        return Err(CONFLICT);
    }
    tx.commit().await?;
    Ok(Json(json!({"hasEvidence":true})))
}
async fn save(
    headers: HeaderMap,
    Path(id): Path<String>,
    Json(input): Json<Draft>,
) -> Result<Json<Value>> {
    persist(headers, id, input, false).await
}
async fn submit(
    headers: HeaderMap,
    Path(id): Path<String>,
    Json(input): Json<Draft>,
) -> Result<Json<Value>> {
    persist(headers, id, input, true).await
}
async fn persist(
    headers: HeaderMap,
    id: String,
    input: Draft,
    finish: bool,
) -> Result<Json<Value>> {
    let (cfg, user) = student(&headers).await?;
    if !uuid(&id) {
        return Err(MISSING);
    }
    if input.answers.len() > 20
        || input
            .answers
            .iter()
            .any(|(k, v)| !uuid(k) || v.chars().count() > 5000)
    {
        return Err(INVALID_INPUT);
    }
    let mut tx = cfg.db.begin().await?;
    let state:Option<(bool,i32)>=sqlx::query_as(
 "SELECT (t.status='IN_PROGRESS' AND s.status='DRAFT' AND t.deadline_at>clock_timestamp()),s.revision
 FROM public.tasks t JOIN public.submissions s ON t.id=s.task_id
 WHERE t.id=$1::uuid AND t.user_id=$2::uuid FOR UPDATE OF t,s")
 .bind(&id).bind(user).persistent(false).fetch_optional(&mut *tx).await?;
    let (open, revision) = state.ok_or(MISSING)?;
    if !open {
        tx.rollback().await?;
        expire(cfg).await?;
        return Err(CLOSED);
    }
    if input.revision != revision {
        return Err(CONFLICT);
    }
    let answers = json!(input.answers);
    let valid: bool = sqlx::query_scalar(
        "SELECT NOT EXISTS(SELECT 1 FROM jsonb_each_text($1) a
 LEFT JOIN public.questions q ON q.task_id=$2::uuid AND q.id::text=a.key
 WHERE q.id IS NULL OR (q.question_type='CHOICE' AND a.value<>'' AND NOT (q.options ? a.value)))",
    )
    .bind(&answers)
    .bind(&id)
    .persistent(false)
    .fetch_one(&mut *tx)
    .await?;
    if !valid {
        return Err(INVALID_INPUT);
    }
    let updated = sqlx::query(
        "WITH tick AS (SELECT clock_timestamp() AS at),
 ready AS (SELECT id,at FROM public.tasks,tick WHERE id=$1::uuid AND at<deadline_at),
 submitted AS (UPDATE public.tasks t SET status='PENDING_GRADING',submitted_at=r.at
 FROM ready r WHERE t.id=r.id AND $3)
 UPDATE public.submissions s SET answers=$2,revision=revision+1,updated_at=r.at,
 status=CASE WHEN $3 THEN 'PENDING_GRADING' ELSE 'DRAFT' END,
 submitted_at=CASE WHEN $3 THEN r.at END FROM ready r WHERE s.task_id=r.id",
    )
    .bind(id)
    .bind(answers)
    .bind(finish)
    .persistent(false)
    .execute(&mut *tx)
    .await?;
    if updated.rows_affected() != 1 {
        tx.rollback().await?;
        expire(cfg).await?;
        return Err(CLOSED);
    }
    tx.commit().await?;
    Ok(Json(json!({"revision":revision+1,"submitted":finish})))
}
