"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/", label: "Home", icon: <><path d="m3 9 7-6 7 6v8a1 1 0 0 1-1 1h-4v-5H8v5H4a1 1 0 0 1-1-1Z" /></> },
  { href: "/gallery", label: "Gallery", icon: <><rect x="3" y="4" width="14" height="13" rx="2" /><circle cx="8" cy="9" r="1.4" /><path d="m5 15 4-4 2.5 2.5 2-2L17 15" /></> },
  { href: "/messages", label: "Chat", icon: <><path d="M3 4.5h14v10H9l-4 3v-3H3Z" /><path d="M6.5 8h7M6.5 11h4.5" /></> },
  { href: "/member", label: "Profile", icon: <><circle cx="10" cy="7" r="3" /><path d="M4 17c.8-2.7 2.8-4 6-4s5.2 1.3 6 4" /></> }
];

export default function MobileDock() {
  const pathname = usePathname();
  return <nav className="mobile-dock" aria-label="Quick navigation">
    {items.map((item) => {
      const active = pathname === item.href || (item.href === "/member" && (pathname.startsWith("/member") || pathname.startsWith("/sign-in")));
      return <Link key={item.href} href={item.href} className={active ? "dock-item dock-active" : "dock-item"} aria-current={active ? "page" : undefined}>
        <svg viewBox="0 0 20 20" aria-hidden="true">{item.icon}</svg><span>{item.label}</span>
      </Link>;
    })}
  </nav>;
}