// Motivational quotes for water tracking
export const waterQuotes = [
  { text: "Water is the driving force of all nature.", author: "Leonardo da Vinci" },
  { text: "Thousands have lived without love, not one without water.", author: "W.H. Auden" },
  { text: "Pure water is the world's first and foremost medicine.", author: "Slovakian Proverb" },
  { text: "Drink water like it's your superpower. 💪", author: "" },
  { text: "Stay hydrated, stay unstoppable! 🚀", author: "" },
  { text: "Your body is 60% water. Keep it topped up! 💧", author: "" },
  { text: "A sip now saves a headache later.", author: "" },
  { text: "Hydration is the foundation of health.", author: "" },
  { text: "Every glass brings you closer to your best self!", author: "" },
  { text: "Water: the cheapest medicine in the world.", author: "" },
  { text: "Small sips, big impact. Keep going! 🌊", author: "" },
  { text: "You're doing great! Another sip? 😊", author: "" },
];

export const getRandomQuote = () => {
  return waterQuotes[Math.floor(Math.random() * waterQuotes.length)];
};

// Level system based on streak days
export interface WaterLevel {
  name: string;
  emoji: string;
  minDays: number;
  color: string; // tailwind class
}

export const waterLevels: WaterLevel[] = [
  { name: "Hydration Novice", emoji: "💧", minDays: 0, color: "text-muted-foreground" },
  { name: "Water Regular", emoji: "🌊", minDays: 4, color: "text-primary" },
  { name: "Hydration Pro", emoji: "⚡", minDays: 8, color: "text-primary" },
  { name: "Aqua Warrior", emoji: "🏆", minDays: 15, color: "text-accent" },
  { name: "Water Legend", emoji: "👑", minDays: 30, color: "text-accent" },
];

export const getLevel = (streakDays: number): WaterLevel => {
  let level = waterLevels[0];
  for (const l of waterLevels) {
    if (streakDays >= l.minDays) level = l;
  }
  return level;
};

export const getNextLevel = (streakDays: number): WaterLevel | null => {
  for (const l of waterLevels) {
    if (streakDays < l.minDays) return l;
  }
  return null;
};
