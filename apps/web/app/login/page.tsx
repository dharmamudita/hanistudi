import { Login } from "@/components/login";
import { home, session } from "@/lib/session";
import { redirect } from "next/navigation";
export const metadata = { title: "Masuk" };
export default async function Page() {
  const account = await session();
  if (account) redirect(home(account.role));
  return <Login admin={false} />;
}
