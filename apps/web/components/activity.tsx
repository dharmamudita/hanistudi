import Link from "next/link";
import Form from "next/form";
import { ChevronLeft, ChevronRight, NotebookPen, Search } from "lucide-react";
import type { Account } from "@/lib/session";
import { options, periods, statuses } from "@/lib/filters";
import { Button } from "./ui/button";
const dates = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  dateStyle: "medium",
});
type ListProps = { account: Account; query: URLSearchParams; section: string };
function route({ account, section }: ListProps) {
  return (account.role === "ADMIN" ? "/admin/" : "/") + section;
}

export function Filters(props: ListProps) {
  const { section, query, account } = props;
  const users = section === "users";
  const placeholder = users
    ? "Cari nama atau NPM"
    : account.role === "ADMIN"
      ? "Nama, NPM, mata kuliah, atau materi"
      : "Cari mata kuliah atau materi";
  const control =
    "h-11 rounded-xl px-3 text-sm border border-border bg-white w-full min-w-0";
  return (
    <div className="mb-5">
      {query.has("student") && (
        <p className="mb-4 text-sm font-semibold wrap-anywhere">
          {account.students?.selected
            ? "Tugas " + account.students.selected
            : "Pengguna tidak ditemukan"}
        </p>
      )}
      <Form
        action={route(props)}
        key={query.toString()}
        className="grid gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap"
      >
        {query.has("student") && (
          <input
            type="hidden"
            name="student"
            value={query.get("student") ?? ""}
          />
        )}
        <label className="relative sm:col-span-2 lg:flex-1 lg:min-w-64">
          <Search
            size={17}
            className="absolute top-3.5 left-3 text-secondary"
          />
          <input
            aria-label="Pencarian"
            type="search"
            name="q"
            defaultValue={query.get("q") ?? ""}
            maxLength={100}
            placeholder={placeholder}
            className={control + " pl-10"}
          />
        </label>
        <select
          aria-label="Status"
          name="status"
          defaultValue={query.get("status") ?? ""}
          className={control + " lg:w-auto"}
        >
          <option value="">Semua status</option>
          {Object.entries(options(section)).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        {!users && (
          <select
            aria-label="Periode"
            name="days"
            defaultValue={query.get("days") ?? ""}
            className={control + " lg:w-auto"}
          >
            <option value="">Semua waktu</option>
            {["1", "-1", "7", "30"].map((key) => (
              <option key={key} value={key}>
                {periods[key]}
              </option>
            ))}
          </select>
        )}
        {!users && (
          <div className="flex items-center gap-2 min-w-0">
            {["min", "max"].map((key) => (
              <input
                key={key}
                name={key}
                className={control + " lg:w-32"}
                type="number"
                min={0}
                max={100}
                aria-label={key === "min" ? "Nilai minimum" : "Nilai maksimum"}
                placeholder={key === "min" ? "Nilai min." : "Nilai maks."}
                defaultValue={query.get(key) ?? ""}
              />
            ))}
          </div>
        )}
        {!users &&
          ["from", "until"].map((k) => (
            <label className="text-xs text-muted" key={k}>
              {k === "from" ? "Mulai tanggal" : "Sampai tanggal"}
              <input
                type="date"
                className={control}
                name={k}
                defaultValue={query.get(k) ?? ""}
              />
            </label>
          ))}
        <Button type="submit" className="h-11">
          Terapkan
        </Button>
      </Form>
      <div className="flex justify-between items-center text-sm text-muted mt-4">
        <span>
          {account.matches} {users ? "pengguna" : "tugas"}
          {!users &&
            (section === "history"
              ? " · Tanggal pengumpulan"
              : " · Tanggal dibuat")}
        </span>
        {["q", "status", "days", "student", "min", "max", "from", "until"].some(
          (k) => query.has(k),
        ) && (
          <Link className="font-semibold text-accent" href={route(props)}>
            Hapus filter
          </Link>
        )}
      </div>
    </div>
  );
}

export function Pagination(props: ListProps) {
  const { page, matches } = props.account;
  const pages = Math.ceil(matches / 10);
  if (pages <= 1) return null;
  function href(n: number) {
    const search = new URLSearchParams(props.query);
    search.set("page", String(n));
    return route(props) + "?" + search;
  }
  return (
    <nav
      aria-label="Halaman hasil"
      className="mt-5 grid grid-cols-[auto_1fr_auto] items-center text-center text-sm text-muted"
    >
      {page > 1 ? (
        <Button asChild variant="ghost" className="bg-white px-3">
          <Link href={href(page - 1)} aria-label="Sebelumnya">
            <ChevronLeft />
          </Link>
        </Button>
      ) : (
        <span />
      )}
      <span>
        Halaman {page} dari {pages}
      </span>
      {page < pages ? (
        <Button asChild variant="ghost" className="bg-white px-3">
          <Link href={href(page + 1)} aria-label="Berikutnya">
            <ChevronRight />
          </Link>
        </Button>
      ) : (
        <span />
      )}
    </nav>
  );
}
export function Activity({
  account,
  history = false,
  filtered = false,
}: {
  account: Account;
  history?: boolean;
  filtered?: boolean;
}) {
  const admin = account.role === "ADMIN";
  const rows = account.recent;
  return (
    <section className="bg-white border border-border rounded-2xl shadow-paper overflow-hidden">
      <h2 className="font-bold p-5 border-b border-border">
        {history ? "Tugas yang dikumpulkan" : "Aktivitas tugas terbaru"}
      </h2>
      {!rows.length ? (
        <div className="text-center px-4 py-10">
          <NotebookPen className="mx-auto mb-3 text-secondary" />
          <p className="font-semibold text-sm">
            {filtered
              ? "Tidak ada tugas yang cocok"
              : history
                ? "Belum ada tugas yang dikumpulkan"
                : "Belum ada aktivitas tugas"}
          </p>
          <p className="text-muted text-sm mt-2">
            {filtered
              ? "Coba ubah kata kunci atau filter."
              : "Riwayat belajar akan muncul di sini."}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((row) => {
            const minutes =
              row.started && row.submitted
                ? Math.max(
                    1,
                    Math.ceil(
                      (Date.parse(row.submitted) - Date.parse(row.started)) /
                        60000,
                    ),
                  )
                : null;
            return (
              <li
                className="grid gap-3 p-5 sm:grid-cols-[minmax(0,1fr)_auto] items-center text-sm"
                key={row.id}
              >
                <div className="min-w-0 wrap-anywhere">
                  <p className="text-xs text-muted mb-1.5">
                    {dates.format(
                      new Date(
                        history && row.submitted ? row.submitted : row.created,
                      ),
                    )}
                    {admin && " · " + row.name}
                    {minutes !== null && " · " + minutes + " menit"}
                  </p>
                  <p className="font-bold">{row.course}</p>
                  <p className="text-muted mt-1">{row.topic}</p>
                  {row.started &&
                    ((!admin && row.status === "IN_PROGRESS") ||
                      row.submitted) && (
                      <Link
                        prefetch={false}
                        href={
                          row.submitted
                            ? (admin ? "/admin/tasks/" : "/history/") + row.id
                            : "/tasks/" + row.id + "/work"
                        }
                        className="mt-3 inline-flex items-center gap-1 py-1 text-accent font-semibold"
                      >
                        {row.submitted ? "Lihat penilaian" : "Lanjutkan"}
                        <ChevronRight size={16} />
                      </Link>
                    )}
                </div>
                <div className="flex items-center gap-3 justify-between">
                  <span
                    className={
                      "text-xs font-semibold rounded-full px-3 py-1.5 " +
                      (row.status === "GRADED"
                        ? "bg-emerald-50 text-emerald-800"
                        : row.status.endsWith("FAILED")
                          ? "bg-red-50 text-red-800"
                          : "bg-pale text-accent")
                    }
                  >
                    {statuses[row.status] ?? "Belum tersedia"}
                  </span>
                  <span
                    className="font-data min-w-12 text-right font-semibold"
                    aria-label="Nilai"
                  >
                    {row.score ?? "—"}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
export function Week({ account }: { account: Account }) {
  const max = Math.max(1, ...account.week.map((d) => d.count));
  const dayName = new Intl.DateTimeFormat("id-ID", {
    weekday: "short",
    timeZone: "Asia/Jakarta",
  });
  return (
    <section className="bg-white mt-6 rounded-2xl border border-border shadow-paper p-5 sm:p-6">
      <div className="flex flex-wrap gap-2 justify-between items-center">
        <h2 className="font-bold">Aktivitas 7 hari terakhir</h2>
        <span className="text-sm text-muted">
          {account.week.reduce((sum, d) => sum + d.count, 0)} tugas dikumpulkan
        </span>
      </div>
      <ol className="grid grid-cols-7 mt-5 gap-2">
        {account.week.map(({ date, count }, i) => (
          <li
            key={date}
            className="flex flex-col items-center gap-1.5 text-xs"
            title={dates.format(new Date(date))}
          >
            <div className="h-20 w-full flex flex-col justify-end items-center gap-1.5">
              <span className="font-data font-semibold">{count}</span>
              <div
                style={{ height: count ? Math.max(6, (56 * count) / max) : 3 }}
                className={
                  "w-3/5 max-w-12 rounded-lg " +
                  (count
                    ? account.role === "ADMIN"
                      ? "bg-[#68618d]"
                      : "bg-primary"
                    : "bg-border")
                }
              />
            </div>
            <span className={i === 6 ? "text-accent font-bold" : "text-muted"}>
              {dayName.format(new Date(date))}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
