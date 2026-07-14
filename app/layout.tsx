import type { Metadata } from "next";
import { headers } from "next/headers";
import { Cormorant_Garamond, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import AmbientPlayer from "./AmbientPlayer";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const display = Cormorant_Garamond({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const metadataBase = new URL(`${protocol}://${host}`);
  const socialImage = new URL("/og.png", metadataBase).toString();

  return {
    metadataBase,
    title: "MIZUSAWA / FRAME — Photography Archive",
    description: "从东京、大阪、上海、九江、济州岛到北京，一册持续生长的摄影档案。",
    icons: { icon: "/favicon.png", shortcut: "/favicon.png" },
    openGraph: {
      title: "MIZUSAWA / FRAME",
      description: "Photography Archive · 2025—2026 · New frames added over time",
      type: "website",
      images: [{ url: socialImage, width: 1200, height: 630, alt: "济州岛暮色中的 MIZUSAWA / FRAME 摄影档案" }],
    },
    twitter: {
      card: "summary_large_image",
      title: "MIZUSAWA / FRAME",
      description: "Photography Archive · 2025—2026 · New frames added over time",
      images: [socialImage],
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${display.variable} antialiased`}
      >
        {children}
        <AmbientPlayer />
      </body>
    </html>
  );
}
