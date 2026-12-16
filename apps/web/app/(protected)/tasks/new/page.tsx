import { requireAccount } from "@/lib/session";
import { CreateTask } from "@/components/create-task";
export const metadata = { title: "Buat tugas" };
export default async function Page() {
  const account = await requireAccount(false, new URLSearchParams());
  return (
    <CreateTask preferences={account.preferences} config={account.config} />
  );
}
