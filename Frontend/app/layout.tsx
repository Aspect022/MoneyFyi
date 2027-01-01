import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "MoneyFyi - Find the payment you made twice",
  description:
    "Checks a small business's bank statement in the browser: payments made twice, unusual amounts, and the day money may run short. Nothing is uploaded.",
  keywords: [
    "fintech",
    "bank statement",
    "small business",
    "India",
    "fraud detection",
    "cashflow",
  ],
  authors: [{ name: "MoneyFyi" }],
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "MoneyFyi",
  },
  icons: {
    icon: [
      { url: "/logo-192.png", sizes: "192x192", type: "image/png" },
      { url: "/logo-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/logo-192.png",
  },
  openGraph: {
    title: "MoneyFyi - Find the payment you made twice",
    description:
      "Checks a small business's bank statement in the browser: payments made twice, unusual amounts, and the day money may run short. Nothing is uploaded.",
    images: [
      {
        url: "/logo.png",
        width: 1200,
        height: 630,
        alt: "MoneyFyi Logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "MoneyFyi - Find the payment you made twice",
    description: "Checks a small business's bank statement in the browser: payments made twice, unusual amounts, and the day money may run short. Nothing is uploaded.",
    images: ["/logo.png"],
  },
};

export const viewport: Viewport = {
  themeColor: "#0F8F6E",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="format-detection" content="telephone=no" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
      </head>
      <body className="font-sans antialiased">
        <ThemeProvider defaultTheme="light" storageKey="moneyfyi-theme">
          {children}
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
