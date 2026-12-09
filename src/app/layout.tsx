import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.childly.in"),
  title: {
    default: "childly — Intentional Short-Form Video for Kids",
    template: "%s | childly",
  },
  description:
    "Parent-controlled weekly schedule & strict content filtering for curated YouTube Shorts and Instagram Reels. Zero open feeds, zero random recommendations.",
  openGraph: {
    title: "childly — Intentional Short-Form Video for Kids",
    description:
      "Give kids character-building YouTube Shorts & Instagram Reels on a parent-controlled weekly schedule—no open search, no unapproved feeds.",
    url: "https://www.childly.in",
    siteName: "childly",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "childly — Safe, Scheduled Shorts & Reels for Kids",
    description:
      "7-day character-building themes, blocklist rules, and distraction-free Kids Mode.",
  },
  icons: {
    icon: "/icon-512.png",
    apple: "/apple-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "childly",
  },
};

export const viewport: Viewport = {
  themeColor: "#F59E0B",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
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
