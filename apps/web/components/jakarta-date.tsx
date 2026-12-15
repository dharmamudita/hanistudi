"use client";
import { useState, useEffect } from "react";
const timeZone = "Asia/Jakarta";
const dateFormat = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "full",
  timeZone,
});
const hourFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  hourCycle: "h23",
  timeZone,
});
export function JakartaDate({ admin }: { admin: boolean }) {
  const [date, setDate] = useState<Date>();
  useEffect(() => {
    const update = () => setDate(new Date());
    update();
    const id = setInterval(update, 30000);
    return () => clearInterval(id);
  }, []);
  const hour = date ? Number(hourFormat.format(date)) : 0;
  const greeting =
    hour < 4 || hour >= 18
      ? "malam"
      : hour < 11
        ? "pagi"
        : hour < 15
          ? "siang"
          : "sore";
  return (
    <>
      <p className="text-sm text-muted font-data min-h-5">
        {date && dateFormat.format(date)}
      </p>
      <h1 className="text-3xl font-bold tracking-tight mt-2">
        {admin
          ? "Dashboard admin"
          : date
            ? "Selamat " + greeting + "!"
            : "Selamat datang!"}
      </h1>
    </>
  );
}
