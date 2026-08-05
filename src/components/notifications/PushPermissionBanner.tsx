import { useState, useEffect } from "react";
import { Bell, BellOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

const VAPID_PUBLIC_KEY = "BI7sYsCGMhLJvCnx1eGQYqLGSaj8XAouITDkp-NwHXbuCJPMG7yGJgZou4PJ0xJ4psKHLoEoS8RtvxtwHV24LYA";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export function PushPermissionBanner() {
  const { user } = useAuth();
  const [permState, setPermState] = useState<NotificationPermission | "unsupported">("default");
  const [dismissed, setDismissed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [iosNeedsInstall, setIosNeedsInstall] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent;
    const isIOS = /iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream;
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone === true;

    if (isIOS && !isStandalone) {
      // iOS Safari only supports Web Push when the site is added to the Home Screen (iOS 16.4+)
      setIosNeedsInstall(true);
      return;
    }
    if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      setPermState("unsupported");
      return;
    }
    setPermState(Notification.permission);
    if (localStorage.getItem("push-banner-dismissed") === "true") {
      setDismissed(true);
    }
  }, []);

  // If permission is already granted, make sure a valid subscription for the
  // current server key exists (keys rotate; old subscriptions stop working).
  useEffect(() => {
    if (!user || permState !== "granted") return;
    (async () => {
      try {
        const registration = await navigator.serviceWorker.register("/sw.js");
        await navigator.serviceWorker.ready;
        let subscription = await registration.pushManager.getSubscription();
        const currentKey = btoa(
          String.fromCharCode(...new Uint8Array(subscription?.options?.applicationServerKey ?? new ArrayBuffer(0))),
        )
          .replace(/\+/g, "-")
          .replace(/\//g, "_")
          .replace(/=+$/, "");
        if (subscription && currentKey !== VAPID_PUBLIC_KEY) {
          await subscription.unsubscribe();
          subscription = null;
        }
        if (!subscription) {
          subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
          });
        }
        const subJson = subscription.toJSON();
        await supabase.from("push_subscriptions").upsert(
          {
            user_id: user.id,
            endpoint: subJson.endpoint!,
            p256dh: subJson.keys!.p256dh!,
            auth: subJson.keys!.auth!,
          },
          { onConflict: "user_id,endpoint" },
        );
      } catch (e) {
        console.error("Push re-subscription failed:", e);
      }
    })();
  }, [user, permState]);

  const subscribe = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const permission = await Notification.requestPermission();
      setPermState(permission);
      if (permission !== "granted") {
        toast.error("Notification permission denied");
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });

      const subJson = subscription.toJSON();
      const { error } = await supabase.from("push_subscriptions").upsert(
        {
          user_id: user.id,
          endpoint: subJson.endpoint!,
          p256dh: subJson.keys!.p256dh!,
          auth: subJson.keys!.auth!,
        },
        { onConflict: "user_id,endpoint" }
      );

      if (error) throw error;
      toast.success("Push notifications enabled! 🔔");
      setDismissed(true);
    } catch (e: any) {
      console.error("Push subscription failed:", e);
      toast.error("Failed to enable notifications");
    } finally {
      setLoading(false);
    }
  };

  const dismiss = () => {
    setDismissed(true);
    localStorage.setItem("push-banner-dismissed", "true");
  };

  if (dismissed) return null;

  if (iosNeedsInstall) {
    return (
      <div className="bg-primary/10 border border-primary/20 rounded-xl p-4 flex items-start gap-3">
        <Bell className="w-5 h-5 text-primary shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-foreground">Enable notifications on iPhone</p>
          <p className="text-xs text-muted-foreground">
            In Safari, tap the Share icon → <strong>Add to Home Screen</strong>. Then open the app from your Home Screen and enable notifications (requires iOS 16.4+).
          </p>
        </div>
        <button onClick={dismiss} className="text-muted-foreground hover:text-foreground p-1">
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  if (permState === "granted" || permState === "unsupported") return null;

  return (
    <div className="bg-primary/10 border border-primary/20 rounded-xl p-4 flex items-center gap-3">
      <Bell className="w-5 h-5 text-primary shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground">Enable push notifications</p>
        <p className="text-xs text-muted-foreground">Get reminders for supplements & medications</p>
      </div>
      <Button size="sm" onClick={subscribe} disabled={loading}>
        {loading ? "Enabling…" : "Enable"}
      </Button>
      <button onClick={dismiss} className="text-muted-foreground hover:text-foreground p-1">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
