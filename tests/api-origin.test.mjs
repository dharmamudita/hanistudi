import { test } from "node:test";
import assert from "node:assert/strict";
import { apiOrigin } from "../apps/web/lib/api-origin.ts";

const production = {
  VERCEL_URL: "protected-deployment.vercel.app",
  VERCEL_ENV: "production",
  NEXT_PUBLIC_APP_URL: "https://hanistudy.vercel.app/",
};

test("production session calls use the public origin instead of the protected deployment", () => {
  assert.equal(apiOrigin(production), "https://hanistudy.vercel.app");
  assert.equal(
    apiOrigin({
      ...production,
      NEXT_PUBLIC_APP_URL: undefined,
      VERCEL_PROJECT_PRODUCTION_URL: "hanistudy.vercel.app",
    }),
    "https://hanistudy.vercel.app",
  );
});

test("preview and local sessions stay isolated from production", () => {
  assert.equal(
    apiOrigin({ ...production, VERCEL_ENV: "preview" }),
    "https://protected-deployment.vercel.app",
  );
  assert.equal(
    apiOrigin({ NEXT_PUBLIC_APP_URL: production.NEXT_PUBLIC_APP_URL }),
    "http://127.0.0.1:4000",
  );
  assert.equal(apiOrigin({ HANI_API_PORT: "4099" }), "http://127.0.0.1:4099");
});

test("misconfigured production origins fail before sending session cookies", () => {
  for (const value of [
    undefined,
    "http://example.com",
    "https://user:pass@example.com",
    "https://example.com/path",
    "https://example.com?x=1",
    "https://example.com#x",
  ]) {
    assert.throws(() =>
      apiOrigin({ ...production, NEXT_PUBLIC_APP_URL: value }),
    );
  }
});
