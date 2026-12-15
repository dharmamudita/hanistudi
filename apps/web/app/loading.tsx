export default function Loading() {
  return (
    <div
      role="status"
      className="mx-auto max-w-5xl p-8 motion-safe:animate-pulse"
    >
      <span className="sr-only">Memuat halaman</span>
      <div className="mb-8 h-10 w-48 rounded-xl bg-soft" />
      <div className="h-56 rounded-2xl bg-pale" />
    </div>
  );
}
