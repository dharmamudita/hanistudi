import { requireAccount } from "@/lib/session";
import { Shell } from "@/components/shell";
import { CreateTask } from "@/components/create-task";
export const metadata = { title: "Buat tugas" };
export default async function Page() {
  const account = await requireAccount(false, new URLSearchParams());
  return (
    <Shell name={account.name} admin={false}>
      <CreateTask preferences={account.preferences} config={account.config} />
    </Shell>
  );
}
