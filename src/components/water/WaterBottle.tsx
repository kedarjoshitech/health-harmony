import { motion } from "framer-motion";

interface WaterBottleProps {
  percentage: number; // 0-100
  goalReached: boolean;
}

export function WaterBottle({ percentage, goalReached }: WaterBottleProps) {
  const clampedPct = Math.min(100, Math.max(0, percentage));

  return (
    <div className="relative flex items-center justify-center">
      {/* Glow effect when goal reached */}
      {goalReached && (
        <motion.div
          className="absolute inset-0 rounded-full bg-primary/20 blur-xl"
          animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.6, 0.3] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
      )}

      {/* Bottle SVG */}
      <svg viewBox="0 0 120 200" className="w-40 h-56 drop-shadow-lg" aria-label={`Water bottle ${clampedPct}% full`}>
        {/* Bottle outline */}
        <defs>
          <clipPath id="bottleClip">
            {/* Neck */}
            <rect x="42" y="10" width="36" height="20" rx="4" />
            {/* Shoulder */}
            <path d="M 30 50 Q 30 30 42 30 L 78 30 Q 90 30 90 50 L 90 170 Q 90 190 70 190 L 50 190 Q 30 190 30 170 Z" />
          </clipPath>
          <linearGradient id="waterGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="hsl(200, 80%, 60%)" stopOpacity="0.9" />
            <stop offset="100%" stopColor="hsl(210, 90%, 45%)" stopOpacity="1" />
          </linearGradient>
        </defs>

        {/* Bottle body (empty) */}
        <g clipPath="url(#bottleClip)">
          <rect x="0" y="0" width="120" height="200" fill="hsl(var(--secondary))" />

          {/* Water fill */}
          <motion.g
            initial={{ y: 200 }}
            animate={{ y: 200 - (clampedPct / 100) * 180 }}
            transition={{ type: "spring", stiffness: 60, damping: 15 }}
          >
            {/* Wave animation */}
            <motion.path
              d="M -20 10 Q 10 0 30 10 Q 50 20 70 10 Q 90 0 110 10 Q 130 20 150 10 L 150 200 L -20 200 Z"
              fill="url(#waterGrad)"
              animate={{ x: [-10, 10, -10] }}
              transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            />
          </motion.g>
        </g>

        {/* Bottle outline stroke */}
        <rect x="42" y="10" width="36" height="20" rx="4" fill="none" stroke="hsl(var(--border))" strokeWidth="2" />
        <path
          d="M 30 50 Q 30 30 42 30 L 78 30 Q 90 30 90 50 L 90 170 Q 90 190 70 190 L 50 190 Q 30 190 30 170 Z"
          fill="none"
          stroke="hsl(var(--border))"
          strokeWidth="2"
        />

        {/* Cap */}
        <rect x="44" y="4" width="32" height="10" rx="3" fill="hsl(var(--muted-foreground))" opacity="0.5" />

        {/* Percentage text */}
        <text x="60" y="115" textAnchor="middle" className="fill-foreground font-bold" fontSize="22" fontFamily="var(--font-display)">
          {Math.round(clampedPct)}%
        </text>
      </svg>
    </div>
  );
}
