export type PresetExercise = {
  name: string;
  muscle_group: string;
  equipment?: string;
  target_sets: number;
  target_reps: number;
  rest_seconds: number;
};

export type PresetTemplate = {
  name: string;
  split_type: "push" | "pull" | "legs" | "custom";
  description: string;
  exercises: PresetExercise[];
};

export const PRESET_TEMPLATES: PresetTemplate[] = [
  {
    name: "Push Day",
    split_type: "push",
    description: "Chest, shoulders, triceps",
    exercises: [
      { name: "Barbell Bench Press", muscle_group: "chest", equipment: "barbell", target_sets: 4, target_reps: 6, rest_seconds: 150 },
      { name: "Overhead Press", muscle_group: "shoulders", equipment: "barbell", target_sets: 4, target_reps: 8, rest_seconds: 120 },
      { name: "Incline Dumbbell Press", muscle_group: "chest", equipment: "dumbbell", target_sets: 3, target_reps: 10, rest_seconds: 90 },
      { name: "Lateral Raises", muscle_group: "shoulders", equipment: "dumbbell", target_sets: 3, target_reps: 12, rest_seconds: 60 },
      { name: "Tricep Pushdown", muscle_group: "triceps", equipment: "cable", target_sets: 3, target_reps: 12, rest_seconds: 60 },
      { name: "Overhead Tricep Extension", muscle_group: "triceps", equipment: "dumbbell", target_sets: 3, target_reps: 12, rest_seconds: 60 },
    ],
  },
  {
    name: "Pull Day",
    split_type: "pull",
    description: "Back, biceps, rear delts",
    exercises: [
      { name: "Deadlift", muscle_group: "back", equipment: "barbell", target_sets: 4, target_reps: 5, rest_seconds: 180 },
      { name: "Pull-Ups", muscle_group: "back", equipment: "bodyweight", target_sets: 4, target_reps: 8, rest_seconds: 120 },
      { name: "Barbell Row", muscle_group: "back", equipment: "barbell", target_sets: 4, target_reps: 8, rest_seconds: 120 },
      { name: "Face Pulls", muscle_group: "shoulders", equipment: "cable", target_sets: 3, target_reps: 15, rest_seconds: 60 },
      { name: "Barbell Curl", muscle_group: "biceps", equipment: "barbell", target_sets: 3, target_reps: 10, rest_seconds: 60 },
      { name: "Hammer Curl", muscle_group: "biceps", equipment: "dumbbell", target_sets: 3, target_reps: 12, rest_seconds: 60 },
    ],
  },
  {
    name: "Leg Day",
    split_type: "legs",
    description: "Quads, hamstrings, glutes, calves",
    exercises: [
      { name: "Barbell Squat", muscle_group: "quads", equipment: "barbell", target_sets: 4, target_reps: 6, rest_seconds: 180 },
      { name: "Romanian Deadlift", muscle_group: "hamstrings", equipment: "barbell", target_sets: 4, target_reps: 8, rest_seconds: 120 },
      { name: "Leg Press", muscle_group: "quads", equipment: "machine", target_sets: 3, target_reps: 10, rest_seconds: 120 },
      { name: "Leg Curl", muscle_group: "hamstrings", equipment: "machine", target_sets: 3, target_reps: 12, rest_seconds: 60 },
      { name: "Walking Lunges", muscle_group: "glutes", equipment: "dumbbell", target_sets: 3, target_reps: 12, rest_seconds: 90 },
      { name: "Standing Calf Raise", muscle_group: "calves", equipment: "machine", target_sets: 4, target_reps: 15, rest_seconds: 60 },
    ],
  },
];

export const MUSCLE_GROUPS = [
  "chest", "back", "shoulders", "biceps", "triceps",
  "quads", "hamstrings", "glutes", "calves", "core", "other",
] as const;

// Epley formula
export const estimate1RM = (weight: number, reps: number): number => {
  if (reps <= 0 || weight <= 0) return 0;
  if (reps === 1) return weight;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
};
