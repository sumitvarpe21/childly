import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "childly — Intentional Short-Form Video for Kids",
  description:
    "Parent-controlled weekly schedule & strict content filtering for curated YouTube Shorts and Instagram Reels.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased selection:bg-amber-200 selection:text-amber-950">
        {children}
      </body>
    </html>
  );
}
