import { requireAccount } from "@/lib/session";
import { Workspace } from "@/components/workspace";
import { notFound } from "next/navigation";
export const metadata = { title: "Ruang latihan" };
export default async function Page({
  params,
}: {
  params: Promise<{ taskId: string }>;
}) {
  const { taskId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(taskId)) notFound();
  await requireAccount(false, new URLSearchParams());
  return <Workspace key={taskId} id={taskId} />;
}
