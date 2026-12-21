import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "CÔNG AN PHƯỜNG TÂN HƯNG — Hệ thống kiểm tra quân số",
    template: "%s | CÔNG AN PHƯỜNG TÂN HƯNG",
  },
  description:
    "Hệ thống kiểm tra quân số và điểm danh sự kiện bằng GPS của Công an phường Tân Hưng.",
  icons: {
    icon: "/brand/ca-emblem.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
