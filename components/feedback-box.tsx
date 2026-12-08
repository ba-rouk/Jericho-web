"use client";
import { FormEvent, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function FeedbackBox() {
  const [open,setOpen]=useState(false);
  const [message,setMessage]=useState("");
  const [name,setName]=useState("");
  const [email,setEmail]=useState("");
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState("");
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setStatus("");
    try {
      const supabase=createClient();
      const {data:{user}}=await supabase.auth.getUser();
      const {error}=await supabase.from("feedback_submissions").insert({
        user_id:user?.id ?? null, name:name.trim() || null, email:email.trim() || null,
        message:message.trim(), page_path:window.location.pathname
      });
      if(error) throw error;
      setMessage(""); setName(""); setEmail(""); setStatus("Thank you. Your feedback has been received.");
      setOpen(false);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Feedback could not be sent. Please try again.");
    } finally { setBusy(false); }
  }
  return <div className="feedback-widget">
    {open && <form className="feedback-panel" onSubmit={submit}>
      <div className="feedback-heading"><div><span className="eyebrow">HELP US IMPROVE</span><h3>Share your feedback</h3></div><button type="button" onClick={()=>setOpen(false)} aria-label="Close feedback">×</button></div>
      <p>Your message will be stored for the choir team to review. This form is awaiting final confirmation of the review process.</p>
      <label>Your name <input value={name} onChange={e=>setName(e.target.value)} maxLength={120} placeholder="Optional"/></label>
      <label>Email <input type="email" value={email} onChange={e=>setEmail(e.target.value)} maxLength={254} placeholder="Optional"/></label>
      <label>Feedback <textarea required minLength={10} maxLength={1500} rows={4} value={message} onChange={e=>setMessage(e.target.value)} placeholder="What should we improve?"/></label>
      <button className="button button-primary button-full" disabled={busy}>{busy?"Sending…":"Send feedback"}</button>
    </form>}
    {status && <p className="feedback-status" role="status">{status}</p>}
    <button className="feedback-trigger" type="button" onClick={()=>setOpen(v=>!v)} aria-expanded={open}>✦ Feedback</button>
  </div>;
}