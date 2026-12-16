import { Shell } from "@/components/shell";

// Only public navigation lives here. Each page and API still validates access.
export default function Layout({ children }: { children: React.ReactNode }) {
  return <Shell admin={false}>{children}</Shell>;
}
