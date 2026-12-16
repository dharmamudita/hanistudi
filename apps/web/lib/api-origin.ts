export function apiOrigin(env: Record<string, string | undefined>) {
  if (!env.VERCEL_URL)
    return "http://127.0.0.1:" + (env.HANI_API_PORT || "4000");

  // Generated production deployment URLs can require Vercel authentication.
  // Preview must keep using its own deployment, never the production backend.
  const value =
    env.VERCEL_ENV === "production"
      ? env.NEXT_PUBLIC_APP_URL ||
        (env.VERCEL_PROJECT_PRODUCTION_URL &&
          "https://" + env.VERCEL_PROJECT_PRODUCTION_URL)
      : "https://" + env.VERCEL_URL;
  if (!value) throw new Error("Origin API produksi belum dikonfigurasi");
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  )
    throw new Error("Origin API Vercel harus berupa origin HTTPS");
  return url.origin;
}
