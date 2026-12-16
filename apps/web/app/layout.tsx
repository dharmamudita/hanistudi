import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/inter";
import "./globals.css";
export const metadata = {
  title: { default: "Hani Study", template: "%s · Hani Study" },
  description: "Belajar dengan tenang, bertumbuh setiap hari.",
};
export const viewport = { viewportFit: "cover", themeColor: "#fbd5e5" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
