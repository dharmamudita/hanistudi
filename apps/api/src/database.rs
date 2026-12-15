use sqlx::{
    postgres::{PgConnectOptions, PgPoolOptions},
    PgPool,
};
use std::time::Duration;

pub fn pool(url: &str) -> Result<PgPool, sqlx::Error> {
    // Supavisor transaction mode cannot rely on session-local prepared statements.
    let mut options = url.parse::<PgConnectOptions>()?.statement_cache_capacity(0);
    if options.get_host().ends_with(".supabase.co") || options.get_host().ends_with(".supabase.com")
    {
        options = options
            .ssl_mode(sqlx::postgres::PgSslMode::VerifyFull)
            .ssl_root_cert_from_pem(include_bytes!("../../../supabase/prod-ca-2021.crt").to_vec());
    }
    Ok(PgPoolOptions::new()
        // PGlite's test socket multiplexes all clients into a single SQL session.
        .max_connections(
            if options.get_host() == "127.0.0.1"
                && std::env::var("HANI_TEST_PGLITE").as_deref() == Ok("1")
            {
                1
            } else {
                2
            },
        )
        .acquire_timeout(Duration::from_secs(5))
        .idle_timeout(Duration::from_secs(30))
        .connect_lazy_with(options))
}

#[cfg(test)]
mod tests {
    #[tokio::test]
    async fn lazy_pool_requires_a_valid_url() {
        assert!(super::pool("invalid").is_err());
        let pool = super::pool("postgres://localhost/hani").unwrap();
        assert_eq!(pool.size(), 0);
        assert_eq!(pool.options().get_max_connections(), 2);
    }
}
