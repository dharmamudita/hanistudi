import { Dashboard } from "@/components/dashboard";
import { userPages } from "@/lib/navigation";
export const dynamicParams = false;
export function generateStaticParams() {
  return userPages.map(({ slug }) => ({ section: slug }));
}
export default async function Page({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  return <Dashboard section={(await params).section} />;
}
