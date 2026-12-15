import { spawn } from "node:child_process";
import { test } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
for (const [binary, port] of [
  ["local", 4098],
  ["health", 4099],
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
        return;
      }
      assert.fail("Tidak ada respons");
    } finally {
      child.kill();
    }
  });
}
