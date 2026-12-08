import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { SiteHeader } from "@/components/SiteHeader";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { PushRegistration } from "@/components/PushRegistration";

const inter = Inter({ subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: {
    default: "Gozaride - Food delivery across South Sudan",
    template: "%s | Gozaride",
  },
  description:
    "Order food from local restaurants across South Sudan and pay cash on delivery. Live tracking, prices in USD and SSP.",
  manifest: "/manifest.json",
  applicationName: "Gozaride",
  appleWebApp: { capable: true, title: "Gozaride", statusBarStyle: "default" },
  openGraph: {
    title: "Gozaride - Food delivery across South Sudan",
    description:
      "Order from local restaurants and pay cash on delivery. Live rider tracking, prices in USD and SSP.",
    siteName: "Gozaride",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Gozaride - Food delivery across South Sudan",
    description:
      "Order from local restaurants and pay cash on delivery. Live rider tracking, prices in USD and SSP.",
  },
};

export const viewport: Viewport = {
  themeColor: "#ea580c",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${inter.className} min-h-screen bg-gray-50 text-gray-900 antialiased`}>
        <AuthProvider>
          <ServiceWorkerRegister />
          <PushRegistration />
          <SiteHeader />
          <main>{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
