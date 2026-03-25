import { motion } from "framer-motion";
import { Activity, Heart, Pill, Moon, Flame, TrendingUp, Droplets, Brain } from "lucide-react";

const widgets = [
  { icon: Activity, label: "Today's Score", value: "—", sub: "Complete habits to score", color: "text-primary" },
  { icon: Flame, label: "Streak", value: "0 days", sub: "Start your streak today", color: "text-streak" },
  { icon: Pill, label: "Supplements", value: "0/0", sub: "No supplements logged yet", color: "text-success" },
  { icon: Moon, label: "Sleep", value: "—", sub: "Connect Fitbit to sync", color: "text-primary" },
  { icon: TrendingUp, label: "Weight", value: "—", sub: "Log your first weight entry", color: "text-warning" },
  { icon: Droplets, label: "Water", value: "0 glasses", sub: "Stay hydrated", color: "text-primary" },
  { icon: Heart, label: "Heart Rate", value: "—", sub: "Connect Fitbit to sync", color: "text-destructive" },
  { icon: Brain, label: "AI Insight", value: "Coming soon", sub: "Powered by Lovable AI", color: "text-primary" },
];

const Dashboard = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">
          Good morning 👋
        </h1>
        <p className="text-muted-foreground mt-1">Here's your health overview for today</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {widgets.map((w, i) => (
          <motion.div
            key={w.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: i * 0.05 }}
            className="bg-card shadow-card rounded-xl p-4 hover:shadow-elevated transition-shadow"
          >
            <div className="flex items-center gap-2 mb-3">
              <w.icon className={`w-5 h-5 ${w.color}`} />
              <span className="text-xs font-medium text-muted-foreground">{w.label}</span>
            </div>
            <p className="text-xl font-display font-bold text-card-foreground">{w.value}</p>
            <p className="text-[11px] text-muted-foreground mt-1">{w.sub}</p>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default Dashboard;
