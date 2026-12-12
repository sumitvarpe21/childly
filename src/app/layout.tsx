import type { Metadata, Viewport } from "next";
import { PwaInstallBanner } from "@/components/PwaInstallBanner";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.childly.in"),
  applicationName: "childly",
  title: {
    default: "childly — Safe, Scheduled YouTube Shorts for Kids",
    template: "%s | childly",
  },
  description:
    "childly (childly.in) gives parents intentional control over YouTube Shorts with trusted channels, a 7-day character-building schedule, strict blocklist filtering, and Marathi, Hindi & English themes.",
  keywords: [
    "childly",
    "childly.in",
    "kids youtube shorts",
    "safe youtube shorts for kids",
    "parental control youtube shorts",
    "character building videos for kids",
    "weekly kids video schedule",
    "marathi hindi english kids shorts",
  ],
  authors: [{ name: "childly" }],
  creator: "childly",
  publisher: "childly",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
  openGraph: {
    title: "childly — Safe, Scheduled YouTube Shorts for Kids",
    description:
      "Give kids character-building YouTube Shorts from trusted channels on a parent-controlled weekly schedule—no open search, no unapproved feeds.",
    url: "https://www.childly.in",
    siteName: "childly",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "childly — Safe, Scheduled YouTube Shorts for Kids",
    description:
      "Trusted channels, 7-day character-building themes, blocklist rules, and distraction-free Kids Mode.",
  },
  verification: {
    google:
      process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ??
      "vBZqw3GLaeG9SPNakovV6Ic0fCSexbXmBfeQ2n4t3ZU",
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

const structuredDataJson = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      name: "childly",
      alternateName: ["Childly", "childly.in"],
      url: "https://www.childly.in",
      description:
        "Parent-controlled weekly schedule, trusted YouTube channels, & strict content filtering for YouTube Shorts.",
    },
    {
      "@type": "WebApplication",
      name: "childly",
      url: "https://www.childly.in",
      applicationCategory: "EducationalApplication",
      operatingSystem: "Web, Android, iOS",
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "INR",
      },
    },
  ],
});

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
      <head>
        <link rel="preconnect" href="https://www.youtube.com" />
        <link rel="preconnect" href="https://i.ytimg.com" />
        <link rel="preconnect" href="https://s.ytimg.com" />
      </head>
      <body className="min-h-screen antialiased selection:bg-amber-200 selection:text-amber-950">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: structuredDataJson }}
        />
        {children}
        <PwaInstallBanner />
      </body>
    </html>
  );
}
