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
const settings = { slug: "settings", title: "Pengaturan", icon: Settings };
export const userPages = [
  { slug: "dashboard", title: "Beranda", icon: House },
  { slug: "tasks", title: "Tugas", icon: BookOpenCheck },
  { slug: "history", title: "Histori", icon: History },
  settings,
  { slug: "chat", title: "Pesan", icon: MessageCircle },
];
export const adminPages = [
  { slug: "dashboard", title: "Ringkasan", icon: LayoutDashboard },
  { slug: "users", title: "Pengguna", icon: Users },
  { slug: "tasks", title: "Tugas", icon: ClipboardList },
  { slug: "chat", title: "Pesan", icon: MessageCircle },
  settings,
];
