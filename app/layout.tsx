import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./theme-scope.css";
import "./member-refresh.css";
import "./nodemia-theme.css";
import "./nodemia-polish.css";
import "./member-experience.css";
import SiteHeader from "@/components/site-header";
import SiteFooter from "@/components/site-footer";
import PwaRegister from "@/components/pwa-register";
import FeedbackBox from "@/components/feedback-box";
import MobileDock from "@/components/mobile-dock";
import GlobalMemberWorkspace from "@/components/global-member-workspace";

export const metadata: Metadata = {
  title: { default: "Jericho Breakers | Breaking Barriers · Building Faith", template: "%s | Jericho Breakers" },
  description: "Discover Jericho Breakers — a choir community built on music, fellowship and a shared purpose.",
  applicationName: "Jericho Breakers",
  appleWebApp: { capable: true, title: "Jericho Breakers", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  manifest: "/manifest.webmanifest",
  icons: { icon: "/brand/jericho-crest.svg", shortcut: "/brand/jericho-crest.svg", apple: "/brand/jericho-crest.svg" }
};
export const viewport: Viewport = { themeColor: "#FFFFFF", colorScheme: "light", width: "device-width", initialScale: 1 };
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><head><link rel="preconnect" href="https://fonts.googleapis.com" /><link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" /><link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=Inter:opsz,wght@14..32,400..700&family=Source+Serif+4:ital,opsz,wght@0,8..60,400..700;1,8..60,400..700&display=swap" rel="stylesheet" /></head><body><div className="site-app-shell"><PwaRegister /><GlobalMemberWorkspace /><SiteHeader />{children}<FeedbackBox /><SiteFooter /></div><MobileDock /></body></html>;
}
