import { spawn } from "node:child_process";
import { test } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
for (const [binary, port] of [
  ["local", 4098],
  ["api-router", 4099],
]) {
  test("HTTP " + binary, async () => {
    const child = spawn(
      "./target/debug/" + binary + (process.platform === "win32" ? ".exe" : ""),
      [],
      {
        windowsHide: true,
        stdio: "inherit",
        env: {
          ...process.env,
          HANI_API_PORT: String(port),
          HANI_GRADING_WORKER: "off",
          VERCEL_DEV: "1",
          VERCEL_DEV_PORT: String(port),
        },
      },
    );
    try {
      for (let i = 0; i < 40; i++) {
        await sleep(125);
        assert.equal(child.exitCode, null);
        const res = await fetch("http://127.0.0.1:" + port + "/api/v1/health", {
          signal: AbortSignal.timeout(2000),
        }).catch(() => null);
        if (!res) continue;
        assert.equal(res.status, 200);
        assert.deepEqual(await res.json(), { status: "ok" });
        for (const [method, path, expected] of [
          ["GET", "/api/v1/auth/me?view=tasks&page=2", 401],
          ["POST", "/api/v1/auth/login", 403],
          ["POST", "/api/v1/auth/admin/login", 403],
          ["PATCH", "/api/v1/users/me", 403],
          ["PATCH", "/api/v1/users/me/password", 403],
          ["GET", "/api/v1/chat", 401],
          ["POST", "/api/v1/manage", 403],
          ["GET", "/api/v1/tasks", 405],
          ["POST", "/api/v1/tasks", 403],
          ["GET", "/api/v1/tasks/00000000-0000-0000-0000-000000000001", 401],
          [
            "POST",
            "/api/v1/tasks/00000000-0000-0000-0000-000000000001/evidence",
            403,
          ],
          [
            "GET",
            "/api/v1/tasks/00000000-0000-0000-0000-000000000001/evaluation",
            401,
          ],
        ]) {
          const response = await fetch("http://127.0.0.1:" + port + path, {
            method,
          });
          assert.equal(response.status, expected, method + " " + path);
        }
        return;
      }
      assert.fail("Tidak ada respons");
    } finally {
      child.kill();
    }
  });
}
