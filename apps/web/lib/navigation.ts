import {
  House,
  BookOpenCheck,
  History,
  Settings,
  Users,
  LayoutDashboard,
  MessageCircle,
  ClipboardList,
} from "lucide-react";
export const userPages = [
  { slug: "dashboard", title: "Beranda", icon: House },
  {
    slug: "tasks",
    title: "Tugas",
    icon: BookOpenCheck,
    description: "Tugas harian dan latihan soal akan tersedia di sini.",
  },
  {
    slug: "history",
    title: "Histori",
    icon: History,
    description: "Riwayat pengerjaan dan hasil evaluasi akan tersedia di sini.",
  },
  {
    slug: "settings",
    title: "Pengaturan",
    icon: Settings,
    description: "Pengaturan profil dan preferensi belajar belum tersedia.",
  },
  {
    slug: "chat",
    title: "Chat admin",
    icon: MessageCircle,
    description: "Percakapan dengan admin belum tersedia.",
  },
];
export const adminPages = [
  { slug: "dashboard", title: "Ringkasan", icon: LayoutDashboard },
  {
    slug: "users",
    title: "Pengguna",
    icon: Users,
    description: "Daftar akun dan aktivitas pengguna akan tersedia di sini.",
  },
  {
    slug: "tasks",
    title: "Tugas",
    icon: ClipboardList,
    description: "Pemantauan tugas dan penilaian belum tersedia.",
  },
  {
    slug: "chat",
    title: "Chat",
    icon: MessageCircle,
    description: "Percakapan dengan pengguna belum tersedia.",
  },
];
