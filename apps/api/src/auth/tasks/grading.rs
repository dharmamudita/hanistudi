use super::{
    actor, config, generate::setting, limit, scoring, uuid, Config, Result, CONFLICT, MISSING,
};
use axum::{extract::Path, http::HeaderMap, Json};
use hmac::{Hmac, Mac};
use serde_json::{json, Value};
use sha2::Sha256;
use std::time::Duration;

fn scheduler(headers: &HeaderMap) -> Result<()> {
    let supplied = headers
        .get("authorization")
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.strip_prefix("Bearer "))
        .filter(|v| v.len() == 64)
        .and_then(|v| hex::decode(v).ok())
        .ok_or(super::INVALID)?;
    let cfg = config()?;
    let mut mac = Hmac::<Sha256>::new_from_slice(cfg.secret.as_bytes()).expect("HMAC key");
    mac.update(b"hani:grading-scheduler:v1");
    mac.verify_slice(&supplied).map_err(|_| super::INVALID)
}

pub(super) async fn ready(headers: HeaderMap) -> Result<Json<Value>> {
    scheduler(&headers)?;
    sqlx::query("SELECT 1")
        .persistent(false)
        .execute(&config()?.db)
        .await?;
    Ok(Json(json!({"ready":true})))
}

pub(super) async fn scheduled(headers: HeaderMap) -> Result<Json<Value>> {
    scheduler(&headers)?;
    Ok(Json(json!({"processed":next().await?})))
}

pub(super) async fn detail(headers: HeaderMap, Path(id): Path<String>) -> Result<Json<Value>> {
    let (cfg, user, admin) = actor(&headers).await?;
    if !uuid(&id) {
        return Err(MISSING);
    }
    let data:Value=sqlx::query_scalar(
 "SELECT jsonb_build_object('course',t.course_name,'topic',t.topic,'student',p.full_name,'note',t.admin_note,
 'submitted',s.submitted_at,'started',t.started_at,'status',s.status,'files',s.evidence_urls,'paper',s.answers ? 'paper',
 'running',coalesce(s.grading_started_at>now()-interval '3 minutes',false),
 'wait',greatest(0,ceil(extract(epoch from (s.submitted_at+interval '3 minutes'-now())))),
 'score',e.final_score,'items',e.question_scores,'feedback',e.feedback,
 'questions',(select jsonb_agg(jsonb_build_object('text',q.question_text,'options',q.options,'answer',s.answers->>q.id::text,
 'key',case when s.status='GRADED' then q.correct_answer end) order by q.position)
 from public.questions q where q.task_id=t.id))
 FROM public.tasks t JOIN public.submissions s ON s.task_id=t.id JOIN public.profiles p ON p.id=t.user_id
 LEFT JOIN LATERAL (select * from public.evaluations where submission_id=s.id order by created_at desc limit 1) e on true
 WHERE t.id=$1::uuid AND (t.user_id=$2::uuid OR $3) AND s.submitted_at IS NOT NULL")
 .bind(id).bind(user).bind(admin).persistent(false).fetch_optional(&cfg.db).await?.ok_or(MISSING)?;
    Ok(Json(data))
}

pub(super) async fn start(headers: HeaderMap, Path(id): Path<String>) -> Result<Json<Value>> {
    let (cfg, user, admin) = actor(&headers).await?;
    if !uuid(&id) {
        return Err(MISSING);
    }
    limit(cfg, &cfg.digest(&format!("grade:{user}")), 15).await?;
    let status = run(cfg, &id, Some(&user), admin).await?;
    Ok(Json(json!({"status":status})))
}

// A short atomic claim keeps the database connection free while Gemini responds.
// A later claim increments revision so a stalled attempt cannot overwrite its result.
async fn run(cfg: &Config, id: &str, user: Option<&str>, admin: bool) -> Result<String> {
    let (submission,revision,input):(String,i32,Value)=sqlx::query_as(
 "UPDATE public.submissions s SET grading_started_at=now(),revision=revision+1
 FROM public.tasks t WHERE t.id=s.task_id AND s.task_id=$1::uuid AND s.submitted_at IS NOT NULL
 AND ($2::uuid IS NULL OR s.user_id=$2::uuid OR $3)
 AND (s.status='PENDING_GRADING' OR ($3 AND s.status IN ('GRADING_FAILED','NEEDS_REVIEW')))
 AND (grading_started_at IS NULL OR grading_started_at<=now()-interval '3 minutes')
 RETURNING s.id::text,s.revision,jsonb_build_object('course',t.course_name,'topic',t.topic,
 'files',s.evidence_urls,'paper',s.answers ? 'paper','questions',(select jsonb_agg(jsonb_build_object('number',q.position,
 'kind',q.question_type,'text',q.question_text,'options',q.options,'key',q.correct_answer,'rubric',q.rubric,
 'answer',s.answers->>q.id::text) order by q.position) from public.questions q where q.task_id=s.task_id))")
 .bind(id).bind(user).bind(admin).persistent(false).fetch_optional(&cfg.db).await?.ok_or(CONFLICT)?;
    let model = setting("GEMINI_MODEL").ok();
    let result = if input["paper"]==true && input["files"]==json!([]) {
        Some(json!({"status":"NEEDS_REVIEW","feedback":{"reason":"Waktu habis tanpa lampiran jawaban. Tidak ada nilai yang diberikan."}}))
    } else {match &model {
        Some(name) => scoring::evaluate(input, name,&cfg.db,id).await.ok(),
        None => None,
    }}
    .unwrap_or_else(|| json!({"status":"GRADING_FAILED"}));
    let status = result["status"].as_str().ok_or(CONFLICT)?;
    let saved=sqlx::query(
 "WITH completed AS (
 UPDATE public.submissions SET status=$3,grading_started_at=null,updated_at=now()
 WHERE id=$1::uuid AND revision=$2 AND grading_started_at is not null RETURNING id,task_id
 ), task AS (UPDATE public.tasks t SET status=$3 FROM completed c WHERE t.id=c.task_id)
 INSERT INTO public.evaluations(submission_id,grading_status,final_score,question_scores,feedback,model_version,graded_at)
 SELECT id,$3,($4::jsonb->>'score')::numeric,$4->'items',$4->'feedback',$5,case when $3='GRADED' then now() end FROM completed")
 .bind(submission).bind(revision).bind(status).bind(&result).bind(model).persistent(false).execute(&cfg.db).await?;
    if saved.rows_affected() != 1 {
        return Err(CONFLICT);
    }
    Ok(status.to_string())
}

async fn next() -> Result<bool> {
    let cfg = config()?;
    super::expire(cfg).await?;
    let id:Option<String>=sqlx::query_scalar("SELECT task_id::text FROM public.submissions
 WHERE status='PENDING_GRADING' AND (submitted_at<=now()-interval '3 minutes' OR evidence_urls<>'[]')
 AND (grading_started_at IS NULL OR grading_started_at<=now()-interval '3 minutes')
 ORDER BY submitted_at LIMIT 1").persistent(false).fetch_optional(&cfg.db).await?;
    if let Some(id) = id {
        run(cfg, &id, None, false).await?;
        return Ok(true);
    }
    Ok(false)
}
pub async fn worker() {
    loop {
        let seconds = match next().await {
            Ok(true) => 2,
            Ok(false) => 20,
            Err(_) => {
                eprintln!("Antrean penilaian belum dapat diproses");
                30
            }
        };
        tokio::time::sleep(Duration::from_secs(seconds)).await;
    }
}
