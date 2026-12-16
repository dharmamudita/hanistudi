use super::{Exercise, INVALID_INPUT};
use crate::auth::{Failure, Result, DOWN};
use axum::http::StatusCode;
use base64::{engine::general_purpose::STANDARD, Engine};
use reqwest::{multipart, Client};
use serde::Deserialize;
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

const BAD_OUTPUT: Failure = Failure(StatusCode::BAD_GATEWAY);
const BAD_FILE: Failure = Failure(StatusCode::UNSUPPORTED_MEDIA_TYPE);
pub(super) fn setting(name: &str) -> Result<String> {
    std::env::var(name)
        .ok()
        .filter(|s| !s.trim().is_empty())
        .ok_or(DOWN)
}

#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct Attachment {
    name: String,
    mime: String,
    data: String,
}
impl Attachment {
    pub(super) fn pdf(&self) -> Result<Option<Vec<u8>>> {
        if self.mime == "application/pdf" {
            Ok(Some(STANDARD.decode(&self.data).map_err(|_| BAD_FILE)?))
        } else {
            Ok(None)
        }
    }
    pub(super) fn inline(&self) -> Value {
        json!({"inlineData":{"mimeType":self.mime,"data":self.data}})
    }
    pub fn validate(&self) -> Result<()> {
        let bytes = STANDARD.decode(&self.data).map_err(|_| BAD_FILE)?;
        if bytes.len() > 3 * 1024 * 1024 {
            return Err(Failure(StatusCode::PAYLOAD_TOO_LARGE));
        }
        let ext = self
            .name
            .rsplit_once('.')
            .ok_or(BAD_FILE)?
            .1
            .to_ascii_lowercase();
        let valid = match (self.mime.as_str(), ext.as_str()) {
            ("image/jpeg", "jpg" | "jpeg") => bytes.starts_with(&[255, 216, 255]),
            ("image/png", "png") => bytes.starts_with(b"\x89PNG\r\n\x1a\n"),
            ("image/webp", "webp") => {
                bytes.starts_with(b"RIFF") && bytes.get(8..12) == Some(b"WEBP")
            }
            ("application/pdf", "pdf") => {
                bytes.starts_with(b"%PDF-") && bytes.windows(5).any(|w| w == b"%%EOF")
            }
            _ => false,
        };
        if !valid {
            return Err(BAD_FILE);
        }
        Ok(())
    }
    pub(crate) async fn image(&self, folder: &'static str) -> Result<Value> {
        self.validate()?;
        if !self.mime.starts_with("image/") {
            return Err(BAD_FILE);
        }
        let client = Client::builder()
            .redirect(reqwest::redirect::Policy::none())
            .build()
            .map_err(|_| DOWN)?;
        self.store(&client, folder).await
    }
    async fn store(&self, client: &Client, folder: &'static str) -> Result<Value> {
        let cloud = setting("CLOUDINARY_CLOUD_NAME")?;
        let timestamp = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_err(|_| DOWN)?
            .as_secs()
            .to_string();

        let signed = format!(
            "folder={folder}&timestamp={timestamp}&type=authenticated{}",
            setting("CLOUDINARY_API_SECRET")?
        );
        let signature = hex::encode(Sha256::digest(signed.as_bytes()));
        let form = multipart::Form::new()
            .text("folder", folder)
            .text("timestamp", timestamp)
            .text("api_key", setting("CLOUDINARY_API_KEY")?)
            .text("signature", signature)
            .text("type", "authenticated")
            .text("file", format!("data:{};base64,{}", self.mime, self.data));
        let response = client
            .post(format!(
                "https://api.cloudinary.com/v1_1/{cloud}/auto/upload"
            ))
            .timeout(Duration::from_secs(30))
            .multipart(form)
            .send()
            .await
            .map_err(|_| DOWN)?;
        if !response.status().is_success() {
            eprintln!("Cloudinary upload: {}", response.status());
            return Err(Failure(StatusCode::FAILED_DEPENDENCY));
        }
        let asset: Value = response.json().await.map_err(|_| DOWN)?;
        if asset["type"] != "authenticated" || !asset["secure_url"].is_string() {
            return Err(DOWN);
        }
        Ok(json!([asset["secure_url"]]))
    }
}

pub(super) fn validate_files(files: &[Attachment]) -> Result<()> {
    if files.len() > 8 || files.iter().map(|f| f.data.len()).sum::<usize>() > 4_194_304 {
        return Err(Failure(StatusCode::PAYLOAD_TOO_LARGE));
    }
    for f in files {
        f.validate()?;
    }
    Ok(())
}

pub(super) async fn store_files(files: &[Attachment], folder: &'static str) -> Result<Value> {
    if files.is_empty() {
        return Ok(json!([]));
    }
    let client = Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .map_err(|_| DOWN)?;
    let mut urls = Vec::new();
    for batch in files.chunks(3) {
        let mut uploads = tokio::task::JoinSet::new();
        for (idx, file) in batch.iter().enumerate() {
            let file = file.clone();
            let client = client.clone();
            uploads.spawn(async move { (idx, file.store(&client, folder).await) });
        }
        let mut ordered = vec![Value::Null; batch.len()];
        while let Some(result) = uploads.join_next().await {
            let (idx, asset) = result.map_err(|_| DOWN)?;
            ordered[idx] = asset?[0].clone();
        }
        urls.extend(ordered);
    }
    Ok(Value::Array(urls))
}

#[derive(Deserialize)]
pub(super) struct Question {
    pub text: String,
    pub kind: String,
    pub options: Vec<String>,
    pub answer: String,
    pub rubric: String,
    #[serde(default)]
    data_rows: Vec<Vec<String>>,
    #[serde(default)]
    entries: Vec<Vec<String>>,
}
#[derive(Deserialize)]
struct Output {
    clarification: String,
    questions: Vec<Question>,
}

fn schema(focus: &str) -> Value {
    let mut schema = json!({"type":"object","required":["clarification","questions"],"properties":{
    "clarification":{"type":"string"},
    "questions":{"type":"array","items":{"type":"object","required":["text","kind","options","answer","rubric"],"properties":{
    "text":{"type":"string"},"kind":{"type":"string","enum":["CHOICE","ESSAY","CASE","CALCULATION","ANALYSIS"]},
    "options":{"type":"array","items":{"type":"string"}},"answer":{"type":"string"},"rubric":{"type":"string"}
    }}}}});
    let item = &mut schema["properties"]["questions"]["items"];
    let rows = json!({"type":"array","items":{"type":"array","items":{"type":"string"}}});
    if matches!(focus, "table" | "journal") {
        item["properties"]["data_rows"] = rows.clone();
        item["required"]
            .as_array_mut()
            .unwrap()
            .push(json!("data_rows"));
        item["properties"]["kind"]["enum"] = json!(["ANALYSIS", "CASE", "CALCULATION"]);
    }
    if focus == "journal" {
        item["properties"]["entries"] = rows;
        item["required"]
            .as_array_mut()
            .unwrap()
            .push(json!("entries"));
    }
    if focus == "calculation" {
        item["properties"]["kind"]["enum"] = json!(["CALCULATION"]);
    }
    schema
}
pub(super) fn render(rows: &[Vec<String>], cols: usize) -> Result<String> {
    if !(2..=32).contains(&rows.len()) || !(2..=10).contains(&cols) {
        return Err(BAD_OUTPUT);
    }
    let mut table = String::new();
    for row in rows {
        if row.len() != cols
            || row
                .iter()
                .any(|cell| cell.contains(['|', '\n', '\r']) || cell.len() > 500)
        {
            return Err(BAD_OUTPUT);
        }
        table.push_str(&format!("\n| {} |", row.join(" | ")));
    }
    Ok(table)
}
// Validate the structured answer key before it is converted to display text.
fn valid_journal(entries: &[Vec<String>]) -> bool {
    let mut balances = std::collections::BTreeMap::new();
    let mut current_date = "";
    for row in entries {
        let [date, account, debit, credit] = row.as_slice() else {
            return false;
        };
        if !matches!(date.trim(), "" | "-") {
            current_date = date.trim();
        }
        if current_date.is_empty()
            || matches!(
                account.trim().to_lowercase().as_str(),
                "" | "-" | "total" | "jumlah"
            )
        {
            return false;
        }
        let parse = |cell: &str| {
            let digits = cell.trim();
            if digits.len() > 16 || !digits.bytes().all(|c| c.is_ascii_digit()) {
                return None;
            }
            digits.parse::<i128>().ok()
        };
        let (Some(d), Some(c)) = (parse(debit), parse(credit)) else {
            return false;
        };
        if (d == 0) == (c == 0) {
            return false;
        }
        *balances.entry(current_date).or_insert(0i128) += d - c;
    }
    !balances.is_empty() && balances.values().all(|v| *v == 0)
}

fn validate(mut output: Output, count: i32, focus: &str) -> Result<Vec<Question>> {
    if !output.clarification.trim().is_empty() {
        return Err(INVALID_INPUT);
    }
    if output.questions.len() != count as usize {
        return Err(BAD_OUTPUT);
    }
    let mut seen = std::collections::HashSet::new();
    for q in &mut output.questions {
        if matches!(focus, "journal" | "table") {
            if q.text.trim().is_empty() || q.text.contains('|') {
                return Err(BAD_OUTPUT);
            }
            let cols = q.data_rows.first().ok_or(BAD_OUTPUT)?.len();
            q.text.push_str(&render(&q.data_rows, cols)?);
        }
        if focus == "journal" {
            if q.answer.contains('|') || !valid_journal(&q.entries) {
                return Err(BAD_OUTPUT);
            }
            q.answer.push_str("\n| Tanggal | Akun | Debit | Kredit |");
            q.answer.push_str(&render(&q.entries, 4)?);
        }
        if q.text.trim().is_empty()
            || q.text.len() > 6000
            || !seen.insert(q.text.trim().to_lowercase())
            || q.answer.trim().is_empty()
            || q.rubric.trim().is_empty()
        {
            return Err(BAD_OUTPUT);
        }
        let key = super::accounting::check(&q.answer);
        let table = q.text.lines().any(|line| line.trim().starts_with('|'));
        if key.uncertain
            || key.mismatch
            || super::accounting::check(&q.text).uncertain
            || (focus == "journal" && (!key.balanced_table || key.unbalanced_table))
            || (matches!(focus, "table" | "journal") && !table)
            || (focus == "calculation" && q.kind != "CALCULATION")
            || (matches!(focus, "journal" | "table") && q.kind == "CHOICE")
        {
            return Err(BAD_OUTPUT);
        }
        match q.kind.as_str() {
            "CHOICE"
                if (4..=5).contains(&q.options.len())
                    && q.options
                        .iter()
                        .all(|v| !v.trim().is_empty() && v.len() <= 1200)
                    && q.options
                        .iter()
                        .collect::<std::collections::HashSet<_>>()
                        .len()
                        == q.options.len()
                    && q.options.contains(&q.answer) => {}
            "ESSAY" | "CASE" | "CALCULATION" | "ANALYSIS" if q.options.is_empty() => {}
            _ => return Err(BAD_OUTPUT),
        }
    }
    Ok(output.questions)
}

pub(super) async fn generate(
    input: &Exercise,
    instructions: &str,
) -> Result<(Vec<Question>, Value)> {
    let client = Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(90))
        .build()
        .map_err(|_| DOWN)?;
    let model = setting("GEMINI_MODEL")?;
    let mut parts = vec![
        json!({"text":json!({"mata_kuliah":input.course,"materi":input.topic,"penjelasan":input.description,"kesulitan":input.difficulty,"jumlah_soal":input.count,"fokus":input.focus}).to_string()}),
    ];
    parts.extend(input.files.iter().map(Attachment::inline));
    let prompt = format!(
        "{}\nPreferensi pengajar untuk gaya soal (tetap ikuti skema dan jumlah yang diminta): {}",
        include_str!("prompt.txt"),
        instructions
    );
    let text = complete(&client, &model, &prompt, parts, schema(&input.focus)).await?;
    let questions = validate(
        serde_json::from_str(&text).map_err(|_| BAD_OUTPUT)?,
        input.count,
        &input.focus,
    )?;
    let urls = store_files(&input.files, "hani-studi/materials").await?;
    Ok((questions, urls))
}

pub(super) async fn complete(
    client: &Client,
    model: &str,
    prompt: &str,
    parts: Vec<Value>,
    schema: Value,
) -> Result<String> {
    let body = json!({
    "systemInstruction":{"parts":[{"text":prompt}]},
    "contents":[{"role":"user","parts":parts}],
    "generationConfig":{"responseMimeType":"application/json","responseJsonSchema":schema,"maxOutputTokens":20000}
    });
    let start = std::time::Instant::now();
    let mut retry = true;
    let response = loop {
        let response = client
            .post(format!(
                "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
            ))
            .header("x-goog-api-key", setting("GEMINI_API_KEY")?)
            .json(&body)
            .send()
            .await
            .map_err(|_| DOWN)?;
        if retry
            && response.status() == StatusCode::SERVICE_UNAVAILABLE
            && start.elapsed() < Duration::from_secs(8)
        {
            retry = false;
            tokio::time::sleep(Duration::from_secs(1)).await;
            continue;
        }
        break response;
    };
    if !response.status().is_success() {
        eprintln!("Gemini: {}", response.status());
        return Err(match response.status() {
            StatusCode::TOO_MANY_REQUESTS => Failure(StatusCode::TOO_MANY_REQUESTS),
            _ => DOWN,
        });
    }
    let result: Value = response.json().await.map_err(|_| BAD_OUTPUT)?;
    let content = result
        .pointer("/candidates/0/content/parts")
        .and_then(Value::as_array)
        .ok_or(BAD_OUTPUT)?;
    let text: String = content
        .iter()
        .filter(|p| p["thought"] != true)
        .filter_map(|p| p["text"].as_str())
        .collect();
    Ok(text)
}

#[test]
fn journal_requires_balanced_key_and_rectangular_data() {
    let sample = |credit: &str| -> Output {
        serde_json::from_value(json!({"clarification":"","questions":[{
            "kind":"CASE","text":"Buat jurnal.","options":[],"answer":"Setoran tunai","rubric":"Akun dan nominal",
            "data_rows":[["Tanggal","Transaksi"],["1 Mei","Modal tunai Rp1.000"]],
            "entries":[["1 Mei","Kas","1000","0"],["1 Mei","Modal","0",credit]]
        }]})).unwrap()
    };
    assert!(validate(sample("1000"), 1, "journal").is_ok());
    assert!(validate(sample("900"), 1, "journal").is_err());
    let mut dates = sample("1000");
    dates.questions[0].entries[1][0] = "2 Mei".into();
    assert!(validate(dates, 1, "journal").is_err());
    let mut both = sample("1000");
    both.questions[0].entries[0][3] = "50".into();
    both.questions[0].entries[1][2] = "50".into();
    assert!(validate(both, 1, "journal").is_err());
    let mut malformed = sample("1000");
    malformed.questions[0].data_rows[1].pop();
    assert!(validate(malformed, 1, "journal").is_err());
}
