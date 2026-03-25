import { motion } from "framer-motion";
import { Activity, Heart, Pill, Moon, Flame, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";

const Index = () => {
  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4">
      {/* Hero */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
        className="text-center max-w-2xl"
      >
        <div className="inline-flex items-center gap-2 bg-secondary text-secondary-foreground px-4 py-2 rounded-full text-sm font-medium mb-6">
          <Heart className="w-4 h-4 text-primary" />
          Personal Health Command Center
        </div>

        <h1 className="text-4xl md:text-5xl font-display font-extrabold tracking-tight text-foreground mb-4">
          Take Control of Your{" "}
          <span className="text-gradient-health">Health & Wellness</span>
        </h1>

        <p className="text-muted-foreground text-lg mb-8 leading-relaxed">
          Track habits, supplements, fitness data from Fitbit, and get AI-powered insights — all in one place.
        </p>

        <Button size="lg" className="bg-gradient-health text-primary-foreground shadow-glow hover:opacity-90 transition-opacity font-semibold text-base px-8 py-6 rounded-xl">
          Get Started
        </Button>
      </motion.div>

      {/* Feature Cards */}
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.3 }}
        className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-16 max-w-3xl w-full"
      >
        {[
          { icon: Activity, label: "Habit Tracking", color: "text-primary" },
          { icon: Pill, label: "Supplements", color: "text-success" },
          { icon: Moon, label: "Sleep & Fitbit", color: "text-primary" },
          { icon: Flame, label: "Streaks", color: "text-streak" },
          { icon: TrendingUp, label: "Health Metrics", color: "text-warning" },
          { icon: Heart, label: "AI Insights", color: "text-destructive" },
        ].map((item, i) => (
          <motion.div
            key={item.label}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay: 0.5 + i * 0.1 }}
            className="bg-card shadow-card rounded-xl p-5 flex flex-col items-center gap-3 hover:shadow-elevated transition-shadow cursor-default"
          >
            <item.icon className={`w-7 h-7 ${item.color}`} />
            <span className="text-sm font-semibold text-card-foreground">{item.label}</span>
          </motion.div>
        ))}
      </motion.div>

      <p className="text-muted-foreground text-xs mt-12">
        Built for Kedar & Maitrali · Powered by Lovable Cloud
      </p>
    </div>
  );
};

export default Index;
