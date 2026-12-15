"use client";
import { Button } from "@/components/ui/button";
export default function ErrorPage() {
  return (
    <main className="mx-auto max-w-lg px-6 py-24 text-center">
      <h1 className="text-2xl font-bold">Halaman belum dapat dimuat</h1>
      <p className="my-5 text-muted">
        Periksa koneksi internet lalu coba lagi.
      </p>
      <Button onClick={() => location.reload()}>Coba lagi</Button>
    </main>
  );
}
