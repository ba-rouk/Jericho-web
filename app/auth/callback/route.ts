import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://jerichobreakers.onrender.com";

function safeNextPath(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/community";
  return value;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const destination = new URL(safeNextPath(searchParams.get("next")), SITE_URL);

  if (!code) {
    return NextResponse.redirect(new URL("/sign-in?error=auth_callback", SITE_URL));
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(new URL("/sign-in?error=auth_callback", SITE_URL));
  }

  if (data.user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("member_status")
      .eq("id", data.user.id)
      .maybeSingle();

    if (profile?.member_status === "visitor" || profile?.member_status === "pending") {
      return NextResponse.redirect(new URL("/member/profile", SITE_URL));
    }
  }

  return NextResponse.redirect(destination);
}
