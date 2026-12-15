export const statuses: Record<string, string> = {
  NOT_STARTED: "Belum mulai",
  GENERATING: "Sedang dibuat",
  GENERATION_FAILED: "Gagal dibuat",
  IN_PROGRESS: "Sedang dikerjakan",
  PENDING_GRADING: "Menunggu penilaian",
  GRADING_FAILED: "Penilaian gagal",
  NEEDS_REVIEW: "Perlu ditinjau",
  GRADED: "Selesai",
};
export const periods: Record<string, string> = {
  "1": "Hari ini",
  "-1": "Kemarin",
  "7": "7 hari terakhir",
  "30": "30 hari terakhir",
};
export function options(view: string) {
  if (view === "users")
    return { active: "Akun aktif", inactive: "Nonaktif" } as Record<
      string,
      string
    >;
  if (view === "history")
    return Object.fromEntries(
      ["PENDING_GRADING", "GRADING_FAILED", "NEEDS_REVIEW", "GRADED"].map(
        (key) => [key, statuses[key]],
      ),
    );
  return statuses;
}
export type Search = Record<string, string | string[] | undefined>;
export function filters(view: string, raw: Search, admin: boolean) {
  const result = new URLSearchParams({ view });
  if (!["history", "tasks", "users"].includes(view)) return result;
  if (
    admin &&
    view === "tasks" &&
    typeof raw.student === "string" &&
    /^[0-9a-f-]{36}$/.test(raw.student)
  )
    result.set("student", raw.student);
  if (typeof raw.q === "string" && raw.q.trim())
    result.set("q", raw.q.trim().slice(0, 100));
  if (
    typeof raw.status === "string" &&
    Object.hasOwn(options(view), raw.status)
  )
    result.set("status", raw.status);
  if (
    view !== "users" &&
    typeof raw.days === "string" &&
    Object.hasOwn(periods, raw.days)
  )
    result.set("days", raw.days);
  if (view === "history" || view === "tasks") {
    for (const key of ["from", "until"]) {
      const value = raw[key];
      if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value))
        result.set(key, value);
    }
    for (const key of ["min", "max"]) {
      const n = raw[key];
      if (typeof n === "string" && /^\d{1,3}$/.test(n) && Number(n) <= 100)
        result.set(key, n);
    }
  }
  if (typeof raw.page === "string" && /^[1-9]\d{0,8}$/.test(raw.page))
    result.set("page", raw.page);
  return result;
}
