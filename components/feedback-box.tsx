"use client";
import { FormEvent, useState } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function FeedbackBox() {
  const pathname = usePathname();
  const [message,setMessage]=useState("");
  const [email,setEmail]=useState("");
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState("");

  if (pathname !== "/") return null;

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setStatus("");
    try {
      const supabase=createClient();
      const {data:{user}}=await supabase.auth.getUser();
      const {error}=await supabase.from("feedback_submissions").insert({
        user_id:user?.id ?? null,
        name:null,
        email:email.trim(),
        message:message.trim(),
        page_path:window.location.pathname
      });
      if(error) throw error;
      setMessage(""); setEmail("");
      setStatus("Thank you. Your feedback has been received.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Feedback could not be sent. Please try again.");
    } finally { setBusy(false); }
  }

  return <section className="landing-feedback" aria-labelledby="landing-feedback-title">
    <div className="landing-feedback-inner">
      <div className="landing-feedback-copy">
        <span className="eyebrow">YOUR VOICE MATTERS</span>
        <h2 id="landing-feedback-title">Share your feedback</h2>
        <p>Tell us what is working well or what we could improve. The choir team appreciates your thoughts.</p>
      </div>
      <form className="landing-feedback-form" onSubmit={submit}>
        <label htmlFor="feedback-email">Email address</label>
        <input id="feedback-email" type="email" required autoComplete="email" maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" />
        <label htmlFor="feedback-message">Your feedback</label>
        <textarea id="feedback-message" required minLength={10} maxLength={1500} rows={5} value={message} onChange={e=>setMessage(e.target.value)} placeholder="Share your thoughts with us…" />
        <button className="button button-primary" type="submit" disabled={busy}>{busy?"Sending…":"Send feedback"}</button>
        {status && <p className="landing-feedback-status" role="status">{status}</p>}
      </form>
    </div>
  </section>;
}