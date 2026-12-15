import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  MessageCircle,
  Users,
  UserCheck,
  ClipboardList,
  CircleCheck,
  Clock,
  ChartNoAxesColumn,
  Flame,
  BookOpen,
  CalendarDays,
} from "lucide-react";
import { adminPages, userPages } from "@/lib/navigation";
import { Button } from "./ui/button";
import { JakartaDate } from "./jakarta-date";
const userStats = [
  ["Tugas selesai", CircleCheck],
  ["Tugas dikerjakan", BookOpen],
  ["Rata-rata nilai", ChartNoAxesColumn],
  ["Streak belajar", Flame],
] as const;
const adminStats = [
  ["Total pengguna", Users],
  ["Aktif hari ini", UserCheck],
  ["Tugas dibuat hari ini", ClipboardList],
  ["Selesai hari ini", CircleCheck],
  ["Belum selesai", Clock],
  ["Rata-rata nilai", ChartNoAxesColumn],
] as const;
const panel = "bg-white border border-border rounded-2xl shadow-paper";
export function Dashboard({
  admin = false,
  section,
}: {
  admin?: boolean;
  section: string;
}) {
  const page = (admin ? adminPages : userPages).find((p) => p.slug === section);
  if (!page) notFound();
  if (page.description)
    return (
      <div className={panel + " py-20 px-5 text-center"}>
        <page.icon className="mx-auto text-accent" size={36} />
        <h1 className="mt-5 text-2xl font-bold">{page.title}</h1>
        <p className="mt-3 text-muted text-sm">{page.description}</p>
        <Button asChild variant="ghost" className="mt-6">
          <Link href={admin ? "/admin/dashboard" : "/dashboard"}>
            Kembali ke dashboard
            <ArrowRight />
          </Link>
        </Button>
      </div>
    );
  return (
    <>
      <JakartaDate admin={admin} />
      <p className="text-muted text-sm mt-2">
        Statistik akan tampil setelah data {admin ? "pengguna" : "belajar"}{" "}
        terhubung.
      </p>
      <dl
        className={
          "my-7 grid gap-3 grid-cols-2 " +
          (admin ? "md:grid-cols-3" : "md:grid-cols-4")
        }
      >
        {(admin ? adminStats : userStats).map(([title, Icon]) => (
          <div key={title} className={panel + " p-4 sm:p-5"}>
            <dt className="flex flex-col lg:flex-row gap-2 lg:items-center text-muted text-sm">
              <Icon size={20} className="text-accent" />
              {title}
            </dt>
            <dd
              aria-label="Belum tersedia"
              className="font-data text-2xl mt-3 font-semibold"
            >
              —
            </dd>
          </div>
        ))}
      </dl>
      {admin ? (
        <Activity />
      ) : (
        <>
          <section className="bg-[#fcebf3] rounded-2xl flex items-center justify-between p-6 md:px-10">
            <div>
              <h2 className="font-bold text-2xl tracking-tight">
                Belajar hari ini
              </h2>
              <p className="mt-3 text-muted text-sm">
                Sedikit demi sedikit, kamu sedang berkembang.
              </p>
              <Button asChild className="mt-6">
                <Link href="/tasks">
                  Lihat tugas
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
          <Link
            aria-label="Chat admin"
            className="fixed right-5 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] md:bottom-7 md:right-8 size-14 rounded-full bg-primary hover:bg-[#ff94c8] shadow-lg shadow-pink-200/50 grid place-items-center"
            href="/chat"
          >
            <MessageCircle />
          </Link>
        </>
      )}
    </>
  );
}
function Activity() {
  return (
    <section className={panel + " overflow-hidden"}>
      <h2 className="font-bold text-lg p-5">Aktivitas hari ini</h2>
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-pale text-muted">
            <tr>
              {[
                "Tanggal",
                "Pengguna",
                "Status",
                "Mata kuliah",
                "Materi",
                "Durasi",
                "Nilai",
              ].map((name) => (
                <th
                  scope="col"
                  className="p-4 whitespace-nowrap font-medium"
                  key={name}
                >
                  {name}
                </th>
              ))}
            </tr>
          </thead>
        </table>
      </div>
      <p className="p-10 text-center text-muted text-sm">
        <CalendarDays className="mx-auto mb-3 text-accent" />
        Data aktivitas belum terhubung.
      </p>
    </section>
  );
}
