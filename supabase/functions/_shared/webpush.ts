// Shared Web Push sender with VAPID signing + aes128gcm payload encryption.
// Raw POSTs to a push endpoint are rejected by FCM/Mozilla/Apple — the request
// must carry a VAPID JWT and an encrypted body.
import webpush from "npm:web-push@3.6.7";

// Keys may be stored with standard-base64 chars or padding; web-push requires
// URL-safe base64 without "=".
function normalizeKey(raw: string | undefined): string {
  return (raw ?? "").trim().replace(/\s/g, "").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const VAPID_PUBLIC_KEY = normalizeKey(Deno.env.get("VAPID_PUBLIC_KEY"));
const VAPID_PRIVATE_KEY = normalizeKey(Deno.env.get("VAPID_PRIVATE_KEY"));
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "mailto:health@lovable.app";

let configured = false;
function configure() {
  if (configured) return;
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
    throw new Error("VAPID keys are not configured");
  }
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  configured = true;
}

export interface PushSubscriptionRow {
  id?: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushPayload {
  title: string;
  body?: string;
  tag?: string;
  url?: string;
}

/**
 * Sends one notification. Returns "sent", "expired" (subscription gone —
 * caller should delete it), or "failed".
 */
export async function sendWebPush(
  sub: PushSubscriptionRow,
  payload: PushPayload,
): Promise<"sent" | "expired" | "failed"> {
  configure();
  try {
    await webpush.sendNotification(
      {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.p256dh, auth: sub.auth },
      },
      JSON.stringify(payload),
      { TTL: 86400 },
    );
    return "sent";
  } catch (e) {
    const status = (e as { statusCode?: number })?.statusCode;
    if (status === 404 || status === 410) return "expired";
    console.error("web-push failed:", status, (e as Error)?.message);
    return "failed";
  }
}

/**
 * Sends to every subscription of a user and prunes dead ones.
 */
export async function sendToSubscriptions(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  subs: PushSubscriptionRow[],
  payload: PushPayload,
): Promise<{ sent: number; failed: number }> {
  let sent = 0;
  let failed = 0;
  for (const sub of subs) {
    const result = await sendWebPush(sub, payload);
    if (result === "sent") sent++;
    else failed++;
    if (result === "expired" && sub.id) {
      await supabase.from("push_subscriptions").delete().eq("id", sub.id);
    }
  }
  return { sent, failed };
}
