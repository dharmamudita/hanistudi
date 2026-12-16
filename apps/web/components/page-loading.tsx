export function PageLoading() {
  return (
    <div
      role="status"
      aria-label="Memuat halaman"
      className="min-h-[65vh] space-y-6 motion-safe:animate-pulse"
    >
      <div className="h-9 w-44 rounded-xl bg-[#f6dce7]" />
      <div className="h-14 rounded-2xl border border-border bg-white/70" />
      <div className="h-64 rounded-3xl border border-border bg-white/70" />
    </div>
  );
}
