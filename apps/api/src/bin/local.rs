#[tokio::main]
async fn main() -> std::io::Result<()> {
    dotenvy::dotenv().ok();
    let port = std::env::var("HANI_API_PORT").unwrap_or_else(|_| "4000".into());
    let listener = tokio::net::TcpListener::bind(format!("127.0.0.1:{port}")).await?;
    println!("Listening on {}", listener.local_addr()?);
    if std::env::var("HANI_GRADING_WORKER").as_deref() != Ok("off") {
        tokio::spawn(hani_api::worker());
    }
    axum::serve(listener, hani_api::router()).await
}
