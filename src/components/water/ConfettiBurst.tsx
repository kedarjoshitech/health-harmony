import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState } from "react";

interface ConfettiBurstProps {
  trigger: boolean;
}

const confettiColors = [
  "hsl(200, 80%, 55%)",
  "hsl(168, 70%, 45%)",
  "hsl(43, 96%, 56%)",
  "hsl(280, 70%, 55%)",
  "hsl(340, 80%, 55%)",
  "hsl(120, 60%, 50%)",
];

function Particle({ index }: { index: number }) {
  const angle = (index / 20) * 360;
  const distance = 80 + Math.random() * 80;
  const x = Math.cos((angle * Math.PI) / 180) * distance;
  const y = Math.sin((angle * Math.PI) / 180) * distance;
  const color = confettiColors[index % confettiColors.length];
  const size = 6 + Math.random() * 6;

  return (
    <motion.div
      className="absolute rounded-full"
      style={{ backgroundColor: color, width: size, height: size }}
      initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
      animate={{ x, y: y - 40, opacity: 0, scale: 0 }}
      transition={{ duration: 1 + Math.random() * 0.5, ease: "easeOut" }}
    />
  );
}

export function ConfettiBurst({ trigger }: ConfettiBurstProps) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (trigger) {
      setShow(true);
      const t = setTimeout(() => setShow(false), 2000);
      return () => clearTimeout(t);
    }
  }, [trigger]);

  return (
    <AnimatePresence>
      {show && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-50">
          {Array.from({ length: 20 }).map((_, i) => (
            <Particle key={i} index={i} />
          ))}
          <motion.div
            className="text-4xl"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 200 }}
          >
            🎉
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
