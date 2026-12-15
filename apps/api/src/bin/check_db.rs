use std::process::ExitCode;

#[tokio::main]
async fn main() -> ExitCode {
    dotenvy::dotenv().ok();
    let Ok(url) = std::env::var("DATABASE_URL") else {
        eprintln!("DATABASE_URL belum diatur.");
        return ExitCode::FAILURE;
    };
    let Ok(pool) = hani_api::database::pool(&url) else {
        eprintln!("Format DATABASE_URL tidak valid.");
        return ExitCode::FAILURE;
    };
    match sqlx::query_scalar::<_, bool>(
        "SELECT relrowsecurity FROM pg_class WHERE oid = 'public.profiles'::regclass",
    )
    .persistent(false)
    .fetch_one(&pool)
    .await
    {
        Ok(true) => {
            println!("Tabel profiles tersedia dan RLS aktif.");
            ExitCode::SUCCESS
        }
        _ => {
            eprintln!("Periksa koneksi, migrasi, dan RLS profiles.");
            ExitCode::FAILURE
        }
    }
}
