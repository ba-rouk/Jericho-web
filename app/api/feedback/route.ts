import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const FEEDBACK_FUNCTION_URL = "https://zzoqklrvivrmmuasizkq.supabase.co/functions/v1/jericho-feedback";
const SITE_ORIGIN = "https://jerichobreakers.onrender.com";
const NOTIFICATION_EMAIL = "jerichobreakersrw@gmail.com";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const pagePath = typeof body.pagePath === "string" && body.pagePath.startsWith("/")
      ? body.pagePath.slice(0, 300)
      : "/";

    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) || email.length > 254) {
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
      page_path: pagePath
    });
    if (insertError) throw insertError;

    const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!publishableKey) {
      console.error("Feedback saved but Supabase publishable key is missing.");
      return NextResponse.json({ saved: true, emailSent: false });
    }

    const mailResponse = await fetch(FEEDBACK_FUNCTION_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": publishableKey,
        "Origin": SITE_ORIGIN,
        "x-forwarded-for": request.headers.get("x-forwarded-for") || "unknown"
      },
      body: JSON.stringify({ email, message, pagePath })
    });
    const mailResult = await mailResponse.json().catch(() => ({}));
    if (!mailResponse.ok || mailResult.sent !== true) {
      console.error("Gmail feedback notification failed:", mailResponse.status, mailResult.error || "unknown error");
      return NextResponse.json({ saved: true, emailSent: false });
    }

    return NextResponse.json({ saved: true, emailSent: true, destination: NOTIFICATION_EMAIL });
  } catch (error) {
    console.error("Feedback submission failed:", error);
    return NextResponse.json({ error: "Feedback could not be saved. Please try again." }, { status: 500 });
  }
}
