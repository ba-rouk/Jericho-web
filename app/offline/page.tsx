import Link from "next/link";
export default function OfflinePage() {
  return <main className="offline-page"><div className="offline-symbol">♫</div><span className="eyebrow">YOU'RE OFFLINE</span><h1>Let's reconnect.</h1><p>This page is not available without an internet connection. Check your connection and try again.</p><Link className="button button-primary" href="/">Try again</Link></main>;
}