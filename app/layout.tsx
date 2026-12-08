import type { Metadata, Viewport } from "next";
import "./globals.css";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import PwaRegister from "@/components/pwa-register";
import MobileDock from "@/components/mobile-dock";
import FeedbackBox from "@/components/feedback-box";

export const metadata: Metadata = {
  title: { default: "Jericho Breakers | Breaking Barriers · Building Faith", template: "%s | Jericho Breakers" },
  description: "Discover Jericho Breakers — a choir community built on music, fellowship and a shared purpose.",
  applicationName: "Jericho Breakers",
  appleWebApp: { capable: true, title: "Jericho Breakers", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  manifest: "/manifest.webmanifest",
  icons: { icon: "/brand/jericho-crest.svg", shortcut: "/brand/jericho-crest.svg", apple: "/brand/jericho-crest.svg" }
};
export const viewport: Viewport = { themeColor: "#087f5b", colorScheme: "light", width: "device-width", initialScale: 1 };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><PwaRegister /><SiteHeader />{children}<FeedbackBox /><SiteFooter /><MobileDock /></body></html>;
}