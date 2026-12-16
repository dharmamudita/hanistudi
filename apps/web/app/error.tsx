"use client";
import { Button } from "@/components/ui/button";
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto max-w-lg px-6 py-24 text-center">
      <h1 className="text-2xl font-bold">Halaman belum dapat dimuat</h1>
      <p className="my-5 text-muted">
        Terjadi gangguan saat memuat halaman. Silakan coba lagi beberapa saat.
      </p>
      <Button onClick={() => retry()}>Coba lagi</Button>
    </main>
  );
}
