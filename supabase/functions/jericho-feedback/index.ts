import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const OWNER_EMAIL = "jerichobreakersrw@gmail.com";
const ALLOWED_ORIGINS = new Set([
  "https://jerichobreakers.onrender.com",
  "http://localhost:3000",
]);
const encoder = new TextEncoder();
const recentRequests = new Map<string, number[]>();

function json(data: Record<string, unknown>, status = 200, origin = "") {
  const headers = new Headers({ "Content-Type": "application/json", "Cache-Control": "no-store" });
  if (ALLOWED_ORIGINS.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");
  }
  return new Response(JSON.stringify(data), { status, headers });
}

function base64Url(bytes: Uint8Array) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64(bytes: Uint8Array) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function rateLimited(key: string) {
  const now = Date.now();
  const recent = (recentRequests.get(key) ?? []).filter((time) => now - time < 60 * 60 * 1000);
  if (recent.length >= 5) return true;
  recent.push(now);
  recentRequests.set(key, recent);
  return false;
}

async function getAccessToken() {
  const clientId = Deno.env.get("GOOGLE_GMAIL_CLIENT_ID");
  const clientSecret = Deno.env.get("GOOGLE_GMAIL_CLIENT_SECRET");
  const refreshToken = Deno.env.get("GOOGLE_GMAIL_REFRESH_TOKEN");
  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error("Gmail OAuth secrets are incomplete. Add the three GOOGLE_GMAIL OAuth secrets.");
  }

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const result = await response.json();
  if (!response.ok || !result.access_token) {
    console.error("Google token refresh failed:", result.error || response.status);
    throw new Error("Google could not refresh the Gmail access token.");
  }
  return result.access_token as string;
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("origin") ?? "";
  if (request.method === "OPTIONS") {
    if (!ALLOWED_ORIGINS.has(origin)) return new Response(null, { status: 403 });
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
        "Access-Control-Max-Age": "86400",
        "Vary": "Origin",
      },
    });
  }

  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405, origin);
  if (!ALLOWED_ORIGINS.has(origin)) return json({ error: "Origin not allowed." }, 403, origin);

  const ip = (request.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  if (rateLimited(ip)) return json({ error: "Too many feedback submissions. Try again later." }, 429, origin);

  try {
    const raw = await request.text();
    if (raw.length > 12_000) return json({ error: "Feedback is too large." }, 413, origin);
    const body = JSON.parse(raw);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const pagePath = typeof body.pagePath === "string" && body.pagePath.startsWith("/")
      ? body.pagePath.slice(0, 300)
      : "/";

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return json({ error: "A valid reply email is required." }, 400, origin);
    }
    if (message.length < 10 || message.length > 1500) {
      return json({ error: "Feedback must be between 10 and 1,500 characters." }, 400, origin);
    }

    const fromEmail = Deno.env.get("GOOGLE_GMAIL_FROM_EMAIL");
    if (!fromEmail) throw new Error("GOOGLE_GMAIL_FROM_EMAIL is missing.");
    const accessToken = await getAccessToken();

    const text = [
      "A new feedback submission was received on the Jericho Breakers website.",
      "",
      `From: ${email}`,
      `Page: ${pagePath}`,
      "",
      "Feedback:",
      message,
      "",
    ].join("\r\n");
    const mime = [
      `From: Jericho Breakers <${fromEmail}>`,
      `To: ${OWNER_EMAIL}`,
      `Reply-To: ${email}`,
      "Subject: New feedback — Jericho Breakers",
      "MIME-Version: 1.0",
      'Content-Type: text/plain; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
      "",
      base64(encoder.encode(text)),
    ].join("\r\n");

    const sendResponse = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw: base64Url(encoder.encode(mime)) }),
    });
    const sendResult = await sendResponse.json().catch(() => ({}));
    if (!sendResponse.ok) {
      console.error("Gmail send failed:", sendResponse.status, sendResult.error?.message || "unknown error");
      throw new Error("Gmail could not send the feedback notification.");
    }

    return json({ sent: true }, 200, origin);
  } catch (error) {
    console.error("Jericho feedback function error:", error);
    return json({ sent: false, error: error instanceof Error ? error.message : "Email delivery failed." }, 500, origin);
  }
});
