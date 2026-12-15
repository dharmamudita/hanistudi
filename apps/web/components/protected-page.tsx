import { Dashboard } from "./dashboard";
import { Shell } from "./shell";
import { requireAccount } from "@/lib/session";
import { filters, type Search } from "@/lib/filters";
import { adminPages, userPages } from "@/lib/navigation";
import { notFound } from "next/navigation";
export type PageProps = {
  params: Promise<{ section: string }>;
  searchParams: Promise<Search>;
};
export async function ProtectedPage({
  params,
  searchParams,
  admin,
}: PageProps & { admin: boolean }) {
  const { section } = await params;
  if (!(admin ? adminPages : userPages).some((p) => p.slug === section))
    notFound();
  const query = filters(section, await searchParams, admin);
  const account = await requireAccount(admin, query);
  query.delete("view");
  return (
    <Shell admin={admin} name={account.name}>
      <Dashboard account={account} section={section} query={query} />
    </Shell>
  );
}
