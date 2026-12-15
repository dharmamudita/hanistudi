import { Login } from "@/components/login";
import { home, session } from "@/lib/session";
import { redirect } from "next/navigation";
export const metadata = { title: "Ruang pengelola" };
export default async function Page() {
  const account = await session();
  if (account) redirect(home(account.role));
  return <Login admin={true} />;
}
