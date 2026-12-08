"use client";
import { useEffect } from "react";
export default function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((error) => console.error("Jericho Breakers service worker registration failed:", error));
  }, []);
  return null;
}