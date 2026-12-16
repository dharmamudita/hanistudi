import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Users,
  CalendarDays,
  ClipboardList,
  CircleCheck,
  Clock,
  ChartNoAxesColumn,
  ChevronRight,
  Flame,
} from "lucide-react";
import { adminPages, userPages } from "@/lib/navigation";
import type { Account } from "@/lib/session";
import { Button } from "./ui/button";
import { JakartaDate } from "./jakarta-date";
import { Chat } from "./chat";
import { AvatarForm, Preferences, ManageUser, Notices } from "./management";
import { Settings } from "./settings";

import { Filters, Pagination, Activity, Week } from "./activity";
const panel = "bg-white border border-border rounded-2xl shadow-paper";
const dates = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const times = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});
export function Dashboard({
  account,
  section,
  query,
}: {
  query: URLSearchParams;
  account: Account;
  section: string;
}) {
  const admin = account.role === "ADMIN";
  const page = (admin ? adminPages : userPages).find((p) => p.slug === section);
  if (!page) notFound();
  if (section === "settings")
    return (
      <>
        <Settings
          admin={admin}
          program={account.program}
          name={account.name}
          identifier={account.identifier}
        />
        <AvatarForm avatar={account.avatar} />
        <Preferences account={account} />
      </>
    );
  const props = { account, section, query };
  if (section === "chat") return <Chat admin={admin} />;
  if (admin) return <Monitor {...props} />;
  if (section !== "dashboard")
    return (
      <>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <h1 className="font-bold text-3xl">{page.title}</h1>
          {section === "tasks" && (
            <Button asChild>
              <Link href="/tasks/new">
                Buat tugas <ArrowRight />
              </Link>
            </Button>
          )}
        </div>
        {section === "history" && (
          <div className="flex flex-wrap gap-x-6 gap-y-2 mb-6 text-muted text-sm">
            <span>
              Dikumpulkan <b>{account.stats.finished}</b>
            </span>
            <span>
              Nilai tertinggi <b>{account.stats.highest ?? "—"}</b>
            </span>
            <span>
              Rata-rata <b>{account.stats.average ?? "—"}</b>
            </span>
          </div>
        )}
        <Filters {...props} />
        <Activity
          account={account}
          history={section === "history"}
          filtered={query.size > 0}
        />
        <Pagination {...props} />
      </>
    );
  const { stats } = account;
  const data = [
    ["Belajar beruntun", account.streak + " hari", Flame],
    ["Sedang dikerjakan", stats.ongoing, Clock],
    ["Tugas selesai", stats.finished, CircleCheck],
    ["Rata-rata nilai", stats.average ?? "—", ChartNoAxesColumn],
  ] as const;
  return (
    <>
      <JakartaDate name={account.name.split(" ")[0]} />
      <section className="ribbon-panel mt-7 border border-[#efc6d8] bg-[#fcebf3] rounded-3xl flex items-center justify-between p-6 md:px-10 shadow-paper">
        <div>
          <h2 className="font-bold text-2xl tracking-tight">
            Belajar hari ini
          </h2>
          <p className="mt-3 text-muted text-sm">
            {stats.today
              ? stats.today + " tugas sudah kamu kumpulkan hari ini."
              : "Sedikit demi sedikit, kamu sedang berkembang."}
          </p>
          <Button asChild className="mt-6">
            <Link
              href={stats.ongoing ? "/tasks?status=IN_PROGRESS" : "/tasks/new"}
            >
              {stats.ongoing ? "Lanjutkan belajar" : "Mulai belajar"}
              <ArrowRight />
            </Link>
          </Button>
        </div>
        <Image
          className="art hidden sm:block w-48"
          src="/studi.webp"
          width={192}
          height={192}
          alt=""
        />
      </section>
      <h2 className="mt-8 text-lg font-bold">Progres belajar</h2>
      <dl className="mt-4 grid gap-3 grid-cols-2 md:grid-cols-4">
        {data.map(([title, value, Icon]) => (
          <div key={title} className={panel + " p-4 sm:p-5"}>
            <dt className="flex flex-col lg:flex-row gap-2 lg:items-center text-muted text-sm">
              <Icon size={20} className="text-accent" />
              {title}
            </dt>
            <dd className="font-data text-2xl mt-3 font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-5 text-sm">
        Target belajar 7 hari ·{" "}
        {account.week.reduce((sum, d) => sum + d.count, 0)} /{" "}
        {account.preferences.target} tugas
      </p>
      <Week account={account} />
      <Notices items={account.notices} />
    </>
  );
}
function Monitor(props: {
  account: Account;
  section: string;
  query: URLSearchParams;
}) {
  const { account, section, query } = props;
  const { stats, students } = account;
  if (!students) throw Error("Data pemantauan tidak tersedia");
  const overview = section === "dashboard";
  const title = overview
    ? "Pemantauan belajar"
    : section === "users"
      ? "Daftar pengguna"
      : "Pemantauan tugas";
  const data = [
    ["Total pengguna", students.count, Users],
    ["Tugas hari ini", stats.created, ClipboardList],
    ["Dikumpulkan hari ini", stats.today, CircleCheck],
  ] as const;
  return (
    <>
      <header className="flex flex-wrap gap-3 items-center justify-between mb-7">
        <div>
          <p className="text-sm text-muted mb-1.5">
            Akademik /{" "}
            {overview
              ? "Ringkasan"
              : section === "users"
                ? "Pengguna"
                : "Tugas"}
          </p>
          <h1 className="text-[26px] lg:text-3xl font-bold tracking-tight">
            {title}
          </h1>
        </div>
        <span className="flex items-center gap-2 text-sm font-data text-muted">
          <CalendarDays size={17} />
          {dates.format(new Date())} · WIB
        </span>
      </header>
      {overview && (
        <>
          <dl className="grid sm:grid-cols-3 rounded-2xl bg-[#353451] text-white divide-y sm:divide-y-0 sm:divide-x divide-white/15 p-3 shadow-paper">
            {data.map(([title, value, Icon]) => (
              <div
                key={title}
                className="flex sm:block items-center justify-between p-3 lg:p-5"
              >
                <dt className="flex items-center gap-2 text-sm text-[#eeedf6]">
                  <Icon size={18} className="text-[#ffb5d9] shrink-0" />
                  {title}
                </dt>
                <dd className="font-data text-2xl sm:text-4xl sm:mt-4 font-semibold">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <div className="flex gap-x-7 gap-y-2 flex-wrap text-sm my-6 text-muted">
            <span>
              Masuk hari ini <b className="text-ink">{students.active}</b>
            </span>
            <span>
              Tugas berjalan <b className="text-ink">{stats.ongoing}</b>
            </span>
            <span>
              Rata-rata nilai <b className="text-ink">{stats.average ?? "—"}</b>
            </span>
          </div>
        </>
      )}
      {overview ? (
        <div className="mb-6">
          <Week account={account} />
        </div>
      ) : (
        <Filters {...props} />
      )}
      {section === "users" && <ManageUser />}
      {students.profile && (
        <section className={panel + " p-5 mb-5"}>
          <h2 className="font-bold">
            {students.selected} ? {students.profile.npm}
          </h2>
          <p className="my-3 text-sm">
            {students.profile.finished} dari {students.profile.total} tugas
            selesai ? Rata-rata {students.profile.average ?? "?"} ?{" "}
            {account.streak} hari beruntun
          </p>
          <p className="text-sm">
            Aktivitas terakhir{" "}
            {students.profile.last
              ? times.format(new Date(students.profile.last))
              : "?"}
          </p>
          <h3 className="my-3 font-semibold">Aktivitas 28 hari</h3>
          <div className="grid grid-cols-7 gap-1">
            {students.profile.calendar.map((d) => (
              <div
                key={d.day}
                title={
                  d.day +
                  " ? " +
                  ["Tanpa tugas", "Belum mulai", "Berjalan", "Dikumpulkan"][
                    d.state
                  ]
                }
                className={
                  "text-center text-xs p-1 rounded " +
                  [
                    "bg-slate-50",
                    "bg-amber-100",
                    "bg-pink-100",
                    "bg-emerald-100",
                  ][d.state]
                }
              >
                {d.day.slice(-2)}
              </div>
            ))}
          </div>
          <p className="text-xs text-muted mt-2">
            Abu-abu tanpa tugas ? Kuning belum mulai ? Merah muda berjalan ?
            Hijau dikumpulkan
          </p>
        </section>
      )}
      {section !== "users" && (
        <Activity account={account} filtered={query.size > 0} />
      )}
      {section !== "tasks" && (
        <section className={panel + " mt-6"}>
          <div className="flex justify-between p-5 items-center border-b border-border">
            <h2 className="font-bold">Akses pengguna</h2>
            {overview && (
              <Link
                className="flex items-center gap-1 text-accent font-semibold text-sm"
                href="/admin/users"
              >
                Lihat semua
                <ChevronRight size={16} />
              </Link>
            )}
          </div>
          {students.list.length === 0 && (
            <p className="p-6 text-muted text-sm">
              {query.size
                ? "Tidak ada pengguna yang cocok."
                : "Belum ada pengguna."}
            </p>
          )}
          {students.list.map((person) => (
            <div
              key={person.id}
              className="flex flex-wrap gap-4 justify-between items-center p-5 border-b border-border last:border-0"
            >
              <div className="flex items-center gap-3">
                <div className="grid place-items-center bg-[#f0effa] font-bold rounded-full size-10">
                  {person.name.charAt(0)}
                </div>
                <div>
                  <p className="font-semibold wrap-anywhere">{person.name}</p>
                  <p className="font-data text-xs text-muted mt-1">
                    {person.npm}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="text-muted">
                  {person.lastLogin
                    ? "Terakhir masuk " +
                      times.format(new Date(person.lastLogin)) +
                      " WIB"
                    : "Belum pernah masuk"}
                </span>
                <span
                  className={
                    person.enabled
                      ? "rounded-full px-3 py-1.5 text-[#19674c] bg-[#e6f7ef]"
                      : "text-muted"
                  }
                >
                  {person.enabled ? "Akun aktif" : "Nonaktif"}
                </span>
                {section === "users" && <ManageUser person={person} />}
                <Link
                  href={"/admin/tasks?student=" + person.id}
                  className="inline-flex items-center gap-1 text-accent font-semibold py-2"
                  aria-label={"Tugas " + person.name}
                >
                  Lihat tugas
                  <ChevronRight size={15} />
                </Link>
              </div>
            </div>
          ))}
        </section>
      )}
      {!overview && <Pagination {...props} />}
    </>
  );
}
