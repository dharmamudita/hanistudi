pub mod database;
use axum::{routing::get, Json, Router};

pub fn router() -> Router {
    Router::new().route(
        "/api/v1/health",
        get(|| async { Json(serde_json::json!({"status":"ok"})) }),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{
        body::Body,
        http::{Request, StatusCode},
    };
    use tower::ServiceExt;

    #[tokio::test]
    async fn only_health_is_available() {
        for (method, path, expected) in [
            ("GET", "/api/v1/health", StatusCode::OK),
            ("POST", "/api/v1/health", StatusCode::METHOD_NOT_ALLOWED),
            ("GET", "/api/v1/admin/dashboard", StatusCode::NOT_FOUND),
            ("POST", "/api/v1/auth/login", StatusCode::NOT_FOUND),
        ] {
            let req = Request::builder()
                .method(method)
                .uri(path)
                .body(Body::empty())
                .unwrap();
            assert_eq!(router().oneshot(req).await.unwrap().status(), expected);
        }
    }
}
