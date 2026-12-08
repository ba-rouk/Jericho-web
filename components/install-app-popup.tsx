"use client";

import { useEffect, useState } from "react";

type InstallChoice = { outcome: "accepted" | "dismissed"; platform: string };
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<InstallChoice>;
};

function isIosDevice() {
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent) ||
    (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
}

function isStandalone() {
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
}

export default function InstallAppPopup() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);
  const [showSteps, setShowSteps] = useState(false);

  useEffect(() => {
    setInstalled(isStandalone());
    setIos(isIosDevice());

    if (isStandalone() || window.sessionStorage.getItem("jericho-install-dismissed") === "1") {
      return;
    }

    const showTimer = window.setTimeout(() => setVisible(true), 2200);
    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setVisible(false);
      setPromptEvent(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      window.clearTimeout(showTimer);
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  function dismiss() {
    window.sessionStorage.setItem("jericho-install-dismissed", "1");
    setVisible(false);
  }

  async function install() {
    if (promptEvent) {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      setPromptEvent(null);
      if (choice.outcome === "accepted") {
        setInstalled(true);
        setVisible(false);
      }
      return;
    }

    setShowSteps(true);
  }

  if (!visible || installed) return null;

  return (
    <>
      <aside className="install-promo" role="dialog" aria-labelledby="install-promo-title" aria-live="polite">
        <button className="install-promo-close" type="button" onClick={dismiss} aria-label="Dismiss app installation prompt">×</button>
        <div className="install-promo-mark" aria-hidden="true">↓</div>
        <div className="install-promo-copy">
          <strong id="install-promo-title">Take Jericho with you</strong>
          <span>Install the choir app for quick access and updates.</span>
        </div>
        <div className="install-promo-actions">
          <button className="install-promo-button" type="button" onClick={install}>Install app</button>
          <button className="install-promo-later" type="button" onClick={dismiss}>Not now</button>
        </div>
      </aside>

      {showSteps && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setShowSteps(false);
        }}>
          <section className="install-dialog" role="dialog" aria-modal="true" aria-labelledby="install-title">
            <button className="dialog-close" onClick={() => setShowSteps(false)} aria-label="Close installation instructions" type="button">×</button>
            <div className="dialog-icon"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 5v14m0 0 5-5m-5 5-5-5M7 22v3h18v-3" /></svg></div>
            <p className="eyebrow">TAKE JERICHO WITH YOU</p>
            <h2 id="install-title">Install Jericho Breakers</h2>
            {ios ? (
              <ol className="install-steps">
                <li>Open this website in Safari.</li>
                <li>Tap the <strong>Share</strong> button.</li>
                <li>Choose <strong>Add to Home Screen</strong>, then tap Add.</li>
              </ol>
            ) : (
              <ol className="install-steps">
                <li>Open this website in Chrome or another supported browser.</li>
                <li>Open the browser menu and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                <li>Confirm to add Jericho Breakers to your device.</li>
              </ol>
            )}
            <p className="dialog-note">Installation options depend on your browser and device. You can continue using the website without installing it.</p>
            <button className="button button-primary button-full" onClick={() => setShowSteps(false)} type="button">Got it</button>
          </section>
        </div>
      )}
    </>
  );
}