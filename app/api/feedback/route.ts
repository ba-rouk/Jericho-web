import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const NOTIFICATION_EMAIL = "jerichobreakersrw@gmail.com";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }
    if (message.length < 10 || message.length > 1500) {
      return NextResponse.json({ error: "Feedback must be between 10 and 1,500 characters." }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const { error: insertError } = await supabase.from("feedback_submissions").insert({
      user_id: user?.id ?? null,
      name: null,
      email,
      message,
      page_path: "/"
    });
    if (insertError) throw insertError;

    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.RESEND_FROM_EMAIL;
    if (!apiKey || !from) {
      return NextResponse.json({ saved: true, emailSent: false });
    }

    const mailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from,
        to: [NOTIFICATION_EMAIL],
        reply_to: email,
        subject: "New feedback — Jericho Breakers",
        text: `A new feedback submission was received on the Jericho Breakers website.\n\nFrom: ${email}\n\nFeedback:\n${message}\n`
      })
    });
    if (!mailResponse.ok) {
      const detail = await mailResponse.text();
      console.error("Feedback notification email failed:", mailResponse.status, detail);
      return NextResponse.json({ saved: true, emailSent: false });
    }

    return NextResponse.json({ saved: true, emailSent: true });
  } catch (error) {
    console.error("Feedback submission failed:", error);
    return NextResponse.json({ error: "Feedback could not be saved. Please try again." }, { status: 500 });
  }
}
