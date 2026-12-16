import { performance } from "node:perf_hooks";

// A small unauthenticated probe, not a load test. Never use a real session.
const origin = new URL(process.env.NEXT_PUBLIC_APP_URL);
if (
  origin.protocol !== "https:" ||
  origin.username ||
  origin.password ||
  origin.pathname !== "/" ||
  origin.search ||
  origin.hash
)
  throw new Error("NEXT_PUBLIC_APP_URL harus berupa origin HTTPS");

for (let sample = 1; sample <= 3; sample++) {
  for (const path of ["/api/v1/health", "/api/v1/auth/me", "/dashboard"]) {
    const start = performance.now();
    const response = await fetch(new URL(path, origin), {
      headers: { cookie: "hani_session=" + "a".repeat(64) },
      redirect: "manual",
      signal: AbortSignal.timeout(20000),
    });
    const body = await response.text();
    const loginRedirect =
      response.headers.get("location") === "/login" ||
      (body.includes("NEXT_REDIRECT") && body.includes("/login"));
    const expected =
      path === "/api/v1/health"
        ? response.status === 200
        : path === "/api/v1/auth/me"
          ? response.status === 401
          : loginRedirect;
    console.log(
      JSON.stringify({
        sample,
        path,
        status: response.status,
        ms: Math.round(performance.now() - start),
        region: response.headers.get("x-vercel-id"),
        expected,
      }),
    );
    if (!expected) process.exitCode = 1;
  }
}
