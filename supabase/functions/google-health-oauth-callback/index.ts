// Exchanges OAuth code for tokens and stores them per user.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const CLIENT_ID = Deno.env.get("GOOGLE_HEALTH_CLIENT_ID")!;
const CLIENT_SECRET = Deno.env.get("GOOGLE_HEALTH_CLIENT_SECRET")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const REDIRECT_URI = `${SUPABASE_URL}/functions/v1/google-health-oauth-callback`;

const TOKEN_URL = "https://api.fitbit.com/oauth2/token";

function htmlRedirect(target: string, message: string) {
  return new Response(
    `<!doctype html><meta charset="utf-8"><title>${message}</title>
<script>try{window.opener&&window.opener.postMessage({type:'google-health-oauth',ok:${JSON.stringify(message.includes("Success"))}},'*');}catch(e){}
setTimeout(function(){window.location.replace(${JSON.stringify(target)})},800);</script>
<body style="font-family:system-ui;padding:2rem;text-align:center"><h2>${message}</h2><p>Redirecting…</p></body>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const stateStr = url.searchParams.get("state");
  const error = url.searchParams.get("error");
  const origin = req.headers.get("origin") || url.origin;
  let returnTo = "/fitbit";
  let userId: string | null = null;

  try {
    if (stateStr) {
      const parsed = JSON.parse(atob(stateStr));
      userId = parsed.uid;
      returnTo = parsed.r || returnTo;
    }
    if (error || !code || !userId) {
      return htmlRedirect(`${origin}${returnTo}?google_health=error`, "Connection cancelled");
    }

    const basic = btoa(`${CLIENT_ID}:${CLIENT_SECRET}`);
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: REDIRECT_URI,
      client_id: CLIENT_ID,
    });
    const tokenRes = await fetch(TOKEN_URL, {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });
    const tokenJson = await tokenRes.json();
    if (!tokenRes.ok) {
      console.error("Token exchange failed", tokenJson);
      return htmlRedirect(`${origin}${returnTo}?google_health=token_error`, "Token exchange failed");
    }

    const expiresAt = new Date(Date.now() + (tokenJson.expires_in ?? 28800) * 1000).toISOString();
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const { error: upsertErr } = await admin.from("google_health_tokens").upsert({
      user_id: userId,
      access_token: tokenJson.access_token,
      refresh_token: tokenJson.refresh_token,
      scope: tokenJson.scope ?? null,
      token_type: tokenJson.token_type ?? "Bearer",
      expires_at: expiresAt,
    });
    if (upsertErr) {
      console.error("Upsert error", upsertErr);
      return htmlRedirect(`${origin}${returnTo}?google_health=store_error`, "Could not save tokens");
    }

    return htmlRedirect(`${origin}${returnTo}?google_health=connected`, "Successfully connected!");
  } catch (e) {
    console.error("Callback fatal", e);
    return htmlRedirect(`${origin}${returnTo}?google_health=error`, "Connection failed");
  }
});
