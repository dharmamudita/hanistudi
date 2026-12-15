import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/inter";
import "./globals.css";
export const metadata = {
  title: { default: "Hani Studi", template: "%s · Hani Studi" },
  description: "Belajar dengan tenang, bertumbuh setiap hari.",
};
export const viewport = { viewportFit: "cover", themeColor: "#ffffff" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
