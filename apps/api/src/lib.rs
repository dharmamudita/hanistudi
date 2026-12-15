mod auth;
pub use auth::tasks::grading::worker;
pub mod database;
use axum::{routing::get, Json, Router};

pub fn router() -> Router {
    Router::new().merge(auth::routes()).route(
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
    async fn protected_routes_fail_closed() {
        for (method, path, expected) in [
            ("GET", "/api/v1/health", StatusCode::OK),
            ("POST", "/api/v1/health", StatusCode::METHOD_NOT_ALLOWED),
            ("GET", "/api/v1/admin/dashboard", StatusCode::NOT_FOUND),
            ("POST", "/api/v1/auth/login", StatusCode::FORBIDDEN),
            ("POST", "/api/v1/auth/logout", StatusCode::FORBIDDEN),
            ("GET", "/api/v1/auth/me", StatusCode::UNAUTHORIZED),
            ("PATCH", "/api/v1/users/me", StatusCode::FORBIDDEN),
            ("PATCH", "/api/v1/users/me/password", StatusCode::FORBIDDEN),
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
