import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Güneş Paneli Optimizasyon Motoru",
  description: "PVGIS tabanlı güneş paneli eğim/yön optimizasyonu ve enerji tahmini",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr">
      <body>{children}</body>
    </html>
  );
}
