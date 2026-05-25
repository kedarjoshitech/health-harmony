import { useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { isMonthlyBackupDue, runMonthlyBackup } from "@/lib/autoBackup";
import { toast } from "sonner";

/**
 * Mount once at app root. When a user is signed in and a monthly backup
 * is due (new calendar month), shows a persistent toast with a one-click
 * "Download now" action. Browsers require a user gesture to trigger the
 * download, so we surface a prompt rather than force it silently.
 */
export const MonthlyBackupReminder = () => {
  const { user } = useAuth();
  const shown = useRef(false);

  useEffect(() => {
    if (!user || shown.current) return;
    if (!isMonthlyBackupDue()) return;
    shown.current = true;

    const t = setTimeout(() => {
      toast("Monthly backup is due", {
        description: "Save a permanent copy of all your health data.",
        duration: Infinity,
        action: {
          label: "Download now",
          onClick: async () => {
            try {
              const b = await runMonthlyBackup(user.id);
              const total = Object.values(b.counts).reduce((s, n) => s + n, 0);
              toast.success(`Monthly backup saved — ${total} records`);
            } catch {
              toast.error("Backup failed. Please try again from Settings.");
            }
          },
        },
      });
    }, 4000);

    return () => clearTimeout(t);
  }, [user]);

  return null;
};
