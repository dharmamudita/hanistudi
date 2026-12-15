use tower::Layer;
use vercel_runtime::{axum::VercelLayer, run, Error};

#[tokio::main]
async fn main() -> Result<(), Error> {
    run(VercelLayer::new().layer(hani_api::router())).await
}
