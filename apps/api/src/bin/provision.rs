//! One-time, insert-only provisioning. Accept credentials over stdin, never argv.
use argon2::{password_hash::SaltString, Argon2, PasswordHasher};
use rand::rngs::OsRng;
use std::{io::Read, process::ExitCode};

async fn provision() -> Result<(), Box<dyn std::error::Error>> {
    dotenvy::dotenv().ok();
    let pool = hani_api::database::pool(&std::env::var("DATABASE_URL")?)?;
    let mut input = String::new();
    std::io::stdin().take(4096).read_to_string(&mut input)?;
    let pairs: [[String; 2]; 2] = serde_json::from_str(&input)?;
    let mut tx = pool.begin().await?;
    for ([id, password], (role, name)) in pairs
        .into_iter()
        .zip([("USER", "Hani"), ("ADMIN", "Pengelola")])
    {
        if id.is_empty()
            || !id.bytes().all(|b| b.is_ascii_digit())
            || !(8..=128).contains(&password.len())
        {
            return Err("invalid input".into());
        }
        let hash = Argon2::default()
            .hash_password(password.as_bytes(), &SaltString::generate(&mut OsRng))
            .map_err(|_| "hash")?
            .to_string();
        sqlx::query("WITH p AS (
            INSERT INTO public.profiles(npm,full_name,role) VALUES
            (CASE WHEN $1::text='USER' THEN $2::text END,$3,$1::text::public.account_role) RETURNING id)
            INSERT INTO hani_internal.credentials(profile_id,identifier,password_hash) SELECT id,$2,$4 FROM p")
            .bind(role).bind(id).bind(name).bind(hash).persistent(false).execute(&mut *tx).await?;
    }
    tx.commit().await?;
    Ok(())
}
#[tokio::main]
async fn main() -> ExitCode {
    if provision().await.is_ok() {
        println!("Dua akun dibuat.");
        ExitCode::SUCCESS
    } else {
        eprintln!("Pembuatan akun gagal. Periksa input, koneksi dan akun yang sudah ada.");
        ExitCode::FAILURE
    }
}
