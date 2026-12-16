import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright";

export async function journal(request, db) {
  const id = randomUUID();
  const generated = await request("", "POST", {
    request: id,
    course: "Akuntansi",
    topic: "Jurnal umum",
    focus: "journal",
    count: 5,
    difficulty: "EASY",
    description:
      "Susun jurnal umum transaksi tunai perusahaan jasa. Setoran modal pemilik mendebit Kas dan mengkredit Modal. Pembelian peralatan tunai mendebit Peralatan dan mengkredit Kas. Pembayaran sewa mendebit Beban Sewa dan mengkredit Kas. Pendapatan tunai mendebit Kas dan mengkredit Pendapatan Jasa. Gunakan contoh tanggal dan nominal rupiah yang bervariasi dari Rp100.000 sampai Rp5.000.000.",
  });
  assert.equal(generated.status, 200);
  const path = "/" + id;
  const work = await (await request(path)).json();
  assert.equal(work.questions.length, 5);
  assert.ok(work.questions.every((q) => q.text.includes("|") && !q.key));
  console.log("Generated five journal exercises with tables");
  // Fixed example so that the deliberate error is always exactly Rp100.000.
  await db.query(
    "update questions set question_text=$2,correct_answer=to_jsonb($3::text),rubric=to_jsonb($4::text) where task_id=$1::uuid and position=1",
    [
      id,
      "Buat jurnal setoran modal tunai Rp1.000.000 pada 1 Mei.",
      "| Tanggal | Akun | Debit | Kredit |\n| 1 Mei | Kas | 1.000.000 | - |\n| 1 Mei | Modal | - | 1.000.000 |",
      "Akun dan sisi benar 50 poin. Nominal dan keseimbangan benar 50 poin.",
    ],
  );
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "chrome",
  });
  let file;
  try {
    const page = await browser.newPage();
    await page.setContent(
      "<style>table{border-collapse:collapse}td,th{border:1px solid;padding:12px}body{font:24px sans-serif}</style>Soal 1<table><tr><th>Tanggal</th><th>Akun</th><th>Debit</th><th>Kredit</th></tr><tr><td>1 Mei</td><td>Kas</td><td>1.000.000</td><td>-</td></tr><tr><td>1 Mei</td><td>Modal</td><td>-</td><td>900.000</td></tr></table>",
    );
    file = {
      name: "jurnal.pdf",
      mime: "application/pdf",
      data: (await page.pdf()).toString("base64"),
    };
  } finally {
    await browser.close();
  }
  assert.equal(
    (await request(path + "/paper", "POST", { revision: 0, files: [file] }))
      .status,
    200,
  );
  const run = await request(path + "/evaluation", "POST");
  const status = (await run.json()).status;
  const result = await (await request(path + "/evaluation")).json();
  assert.equal(status, "GRADED", result.feedback?.reason);
  const item = result.items[0];
  assert.ok(item.checks.some((note) => note.includes("Selisih 100.000")));
  assert.ok(item.percent < 100 && item.percent > 0);
  assert.ok(result.items.slice(1).every((q) => q.percent === 0));
  console.log(
    "Verified debit/credit difference of Rp100.000 and partial score",
    item.percent,
  );
}
