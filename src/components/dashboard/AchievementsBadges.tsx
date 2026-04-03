import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Trophy, Lock } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Achievement, computeAchievements } from "@/lib/achievements";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";

const CATEGORY_COLORS: Record<string, string> = {
  streak: "from-orange-500/20 to-amber-500/20 border-amber-300/50",
  habit: "from-primary/20 to-emerald-500/20 border-primary/30",
  supplement: "from-violet-500/20 to-purple-500/20 border-violet-300/50",
  health: "from-blue-500/20 to-cyan-500/20 border-blue-300/50",
  goal: "from-yellow-500/20 to-amber-500/20 border-yellow-300/50",
};

export function AchievementsBadges() {
  const { user } = useAuth();
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    computeAchievements(user.id).then((a) => {
      setAchievements(a);
      setLoading(false);
    });
  }, [user]);

  const unlocked = achievements.filter((a) => a.unlocked);
  const locked = achievements.filter((a) => !a.unlocked);

  if (loading) {
    return (
      <div className="bg-card rounded-xl p-6 shadow-card">
        <div className="flex items-center gap-2 mb-4">
          <Trophy className="w-5 h-5 text-accent" />
          <h3 className="font-display font-bold text-foreground">Achievements</h3>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-muted/50 rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-xl p-6 shadow-card">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Trophy className="w-5 h-5 text-accent" />
          <h3 className="font-display font-bold text-foreground">Achievements</h3>
        </div>
        <span className="text-xs text-muted-foreground font-medium">
          {unlocked.length}/{achievements.length} unlocked
        </span>
      </div>

      {/* Unlocked badges */}
      {unlocked.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          {unlocked.map((a, i) => (
            <motion.div
              key={a.id}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.05, duration: 0.3 }}
              className={cn(
                "relative rounded-lg border bg-gradient-to-br p-3 text-center",
                CATEGORY_COLORS[a.category]
              )}
            >
              <span className="text-2xl">{a.emoji}</span>
              <p className="text-xs font-semibold text-foreground mt-1 leading-tight">{a.title}</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">{a.description}</p>
            </motion.div>
          ))}
        </div>
      )}

      {/* Locked badges — next to unlock */}
      {locked.length > 0 && (
        <>
          <p className="text-xs font-medium text-muted-foreground mb-2">Next to unlock</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {locked.slice(0, 4).map((a) => (
              <div
                key={a.id}
                className="relative rounded-lg border border-border bg-muted/30 p-3 text-center opacity-70"
              >
                <div className="relative inline-block">
                  <span className="text-2xl grayscale">{a.emoji}</span>
                  <Lock className="w-3 h-3 text-muted-foreground absolute -bottom-0.5 -right-1" />
                </div>
                <p className="text-xs font-semibold text-muted-foreground mt-1 leading-tight">{a.title}</p>
                <Progress value={a.progress || 0} className="h-1 mt-1.5" />
                <p className="text-[10px] text-muted-foreground mt-0.5">{Math.round(a.progress || 0)}%</p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
