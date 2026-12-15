import { Evaluation } from "@/components/evaluation";
import { Shell } from "@/components/shell";
import { requireAccount } from "@/lib/session";
import { notFound } from "next/navigation";
export const metadata = { title: "Detail penilaian" };
export default async function Page({
  params,
}: {
  params: Promise<{ taskId: string }>;
}) {
  const account = await requireAccount(false, new URLSearchParams());
  const { taskId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(taskId)) notFound();
  return (
    <Shell admin={false} name={account.name}>
      <div className="mx-auto max-w-3xl">
        <Evaluation key={taskId} id={taskId} admin={false} />
      </div>
    </Shell>
  );
}
