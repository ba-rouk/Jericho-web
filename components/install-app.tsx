"use client";
import { useEffect, useState } from "react";

type InstallChoice = { outcome: "accepted" | "dismissed"; platform: string };
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<InstallChoice> };

function isIosDevice() {
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent) ||
    (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
}
function isStandalone() {
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
}

export default function InstallApp({ compact = false }: { compact?: boolean }) {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [instructionsOpen, setInstructionsOpen] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    setInstalled(isStandalone());
    setIos(isIosDevice());
    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
      setInstructionsOpen(false);
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  async function handleInstall() {
    if (!promptEvent) { setInstructionsOpen(true); return; }
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setPromptEvent(null);
  }

  if (installed) return compact ? null : <span className="installed-label">App installed</span>;

  return <>
    <button className={compact ? "install-button install-button-compact" : "install-button"} onClick={handleInstall} type="button">
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.5v9m0 0 3.4-3.4M10 11.5 6.6 8.1M3.5 13.5v2A1.5 1.5 0 0 0 5 17h10a1.5 1.5 0 0 0 1.5-1.5v-2" /></svg>
      <span>{compact ? "Install" : "Get the app"}</span>
    </button>
    {instructionsOpen && <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setInstructionsOpen(false); }}>
      <section className="install-dialog" role="dialog" aria-modal="true" aria-labelledby="install-title">
        <button className="dialog-close" onClick={() => setInstructionsOpen(false)} aria-label="Close installation instructions" type="button">×</button>
        <div className="dialog-icon"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 5v14m0 0 5-5m-5 5-5-5M7 22v3h18v-3" /></svg></div>
        <p className="eyebrow">TAKE JERICHO WITH YOU</p>
        <h2 id="install-title">Install Jericho Breakers</h2>
        {ios ? <ol className="install-steps"><li>Open this website in Safari.</li><li>Tap the <strong>Share</strong> button.</li><li>Choose <strong>Add to Home Screen</strong>, then tap Add.</li></ol> :
          <ol className="install-steps"><li>Open this website in Chrome or another supported browser.</li><li>Open the browser menu and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li><li>Confirm to add Jericho Breakers to your device.</li></ol>}
        <p className="dialog-note">Installation options depend on your browser and device. You can keep using the website without installing it.</p>
        <button className="button button-primary button-full" onClick={() => setInstructionsOpen(false)} type="button">Got it</button>
      </section>
    </div>}
  </>;
}