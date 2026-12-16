import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { apiOrigin } from "./api-origin";
export type Account = {
  avatar: string | null;
  preferences: {
    difficulty: string;
    count: number;
    target: number;
    tasks: boolean;
    grades: boolean;
    messages: boolean;
  };
  config: {
    max: number;
    enabled: boolean;
    instructions: string | null;
    courses: string[];
  };
  notices: { id: string; title: string; message: string; type: string }[];
  name: string;
  identifier: string;
  program: string | null;
  streak: number;
  week: { date: string; count: number }[];
  page: number;
  matches: number;
  role: "ADMIN" | "USER";
  stats: {
    total: number;
    created: number;
    today: number;
    finished: number;
    ongoing: number;
    average: number | null;
    highest: number | null;
  };
  students: null | {
    profile: null | {
      npm: string;
      total: number;
      finished: number;
      average: number | null;
      last: string | null;
      calendar: { day: string; state: number }[];
    };
    selected: string | null;
    count: number;
    active: number;
    list: {
      id: string;
      name: string;
      npm: string;
      enabled: boolean;
      lastLogin: string | null;
    }[];
  };
  recent: {
    id: string;
    name: string;
    course: string;
    topic: string;
    submitted: string | null;
    started: string | null;
    created: string;
    status: string;
    score: number | null;
  }[];
};
export async function session(
  query = new URLSearchParams(),
): Promise<Account | null> {
  const token = (await cookies()).get("hani_session")?.value;
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  const origin = apiOrigin(process.env);
  const headers: Record<string, string> = { cookie: "hani_session=" + token };
  if (process.env.VERCEL_URL && process.env.VERCEL_AUTOMATION_BYPASS_SECRET)
    headers["x-vercel-protection-bypass"] =
      process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  const res = await fetch(origin + "/api/v1/auth/me?" + query, {
    cache: "no-store",
    headers,
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
  });
  const json = res.headers.get("content-type")?.includes("application/json");
  if (res.status === 401 && json) return null;
  if (res.status >= 300 && res.status < 400)
    throw new Error(
      "API sesi menerima redirect; periksa origin dan Deployment Protection",
    );
  if (!res.ok || !json)
    throw new Error("Gagal memeriksa sesi: HTTP " + res.status);
  return res.json();
}
export function home(role: Account["role"]) {
  return role === "ADMIN" ? "/admin/dashboard" : "/dashboard";
}
export async function requireAccount(admin: boolean, query: URLSearchParams) {
  const account = await session(query);
  if (!account) redirect(admin ? "/admin" : "/login");
  if (account.role !== (admin ? "ADMIN" : "USER")) redirect(home(account.role));
  return account;
}
