import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SwiftletCare | Environmental Monitoring",
  description:
    "Hệ thống giám sát và điều khiển môi trường nhà yến SwiftletCare.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
