// Returns a Google Health (Fitbit) OAuth authorization URL for the signed-in user.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const CLIENT_ID = (Deno.env.get("GOOGLE_OAUTH_CLIENT_ID") || "").trim();
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const REDIRECT_URI = `${SUPABASE_URL}/functions/v1/google-health-oauth-callback`;
// Google Health API scopes (post-Fitbit migration).
const SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/googlehealth.activity_and_fitness.readonly",
  "https://www.googleapis.com/auth/googlehealth.health_metrics_and_measurements.readonly",
  "https://www.googleapis.com/auth/googlehealth.sleep.readonly",
  "https://www.googleapis.com/auth/googlehealth.nutrition.readonly",
  "https://www.googleapis.com/auth/googlehealth.profile.readonly",
].join(" ");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });

    if (!CLIENT_ID) {
      return new Response(JSON.stringify({ error: "GOOGLE_OAUTH_CLIENT_ID secret is empty" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    console.log("oauth-start client_id prefix:", CLIENT_ID.slice(0, 12), "len:", CLIENT_ID.length);

    let returnTo = "/fitbit";
    try {
      const body = await req.json();
      if (body?.return_to) returnTo = String(body.return_to);
    } catch { /* no body or invalid JSON */ }
    const url = new URL(req.url);
    if (returnTo === "/fitbit") {
      const queryReturnTo = url.searchParams.get("return_to");
      if (queryReturnTo) returnTo = queryReturnTo;
    }
    const reqOrigin = req.headers.get("origin") || `${url.protocol}//${url.host}`;
    const returnUrl = returnTo.startsWith("http") ? returnTo : `${reqOrigin}${returnTo}`;
    const state = btoa(JSON.stringify({ uid: user.id, r: returnUrl, n: crypto.randomUUID() }));

    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("client_id", CLIENT_ID);
    authUrl.searchParams.set("redirect_uri", REDIRECT_URI);
    authUrl.searchParams.set("scope", SCOPES);
    authUrl.searchParams.set("state", state);
    authUrl.searchParams.set("access_type", "offline");
    authUrl.searchParams.set("include_granted_scopes", "true");
    authUrl.searchParams.set("prompt", "consent");

    return new Response(JSON.stringify({ url: authUrl.toString(), redirect_uri: REDIRECT_URI }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
