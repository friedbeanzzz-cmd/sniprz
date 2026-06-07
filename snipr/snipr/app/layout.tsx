import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Snipr — undervalued deal sniper",
  description: "Hunt mispriced listings, project resale, get alerts.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
