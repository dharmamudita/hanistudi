import { Dashboard } from "@/components/dashboard";
import { adminPages } from "@/lib/navigation";
export const dynamicParams = false;
export function generateStaticParams() {
  return adminPages.map(({ slug }) => ({ section: slug }));
}
export default async function Page({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  return <Dashboard admin section={(await params).section} />;
}
