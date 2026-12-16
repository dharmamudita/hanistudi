import { Evaluation } from "@/components/evaluation";
import { requireAccount } from "@/lib/session";
import { notFound } from "next/navigation";
export const metadata = { title: "Detail penilaian" };
export default async function Page({
  params,
}: {
  params: Promise<{ taskId: string }>;
}) {
  await requireAccount(false, new URLSearchParams());
  const { taskId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(taskId)) notFound();
  return (
    <div className="mx-auto max-w-3xl">
      <Evaluation key={taskId} id={taskId} admin={false} />
    </div>
  );
}
