
-- Exercises library
CREATE TABLE public.exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  muscle_group TEXT NOT NULL DEFAULT 'other',
  equipment TEXT,
  notes TEXT,
  is_preset BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own exercises select" ON public.exercises FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own exercises insert" ON public.exercises FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own exercises update" ON public.exercises FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "own exercises delete" ON public.exercises FOR DELETE USING (auth.uid() = user_id);
CREATE TRIGGER trg_exercises_updated BEFORE UPDATE ON public.exercises FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Workout templates
CREATE TABLE public.workout_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  split_type TEXT NOT NULL DEFAULT 'custom',
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.workout_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own tpl select" ON public.workout_templates FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own tpl insert" ON public.workout_templates FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own tpl update" ON public.workout_templates FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "own tpl delete" ON public.workout_templates FOR DELETE USING (auth.uid() = user_id);
CREATE TRIGGER trg_tpl_updated BEFORE UPDATE ON public.workout_templates FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Template exercises join
CREATE TABLE public.workout_template_exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  template_id UUID NOT NULL REFERENCES public.workout_templates(id) ON DELETE CASCADE,
  exercise_id UUID NOT NULL REFERENCES public.exercises(id) ON DELETE CASCADE,
  display_order INTEGER NOT NULL DEFAULT 0,
  target_sets INTEGER NOT NULL DEFAULT 3,
  target_reps INTEGER NOT NULL DEFAULT 10,
  rest_seconds INTEGER NOT NULL DEFAULT 90,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.workout_template_exercises ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own tplx select" ON public.workout_template_exercises FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own tplx insert" ON public.workout_template_exercises FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own tplx update" ON public.workout_template_exercises FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "own tplx delete" ON public.workout_template_exercises FOR DELETE USING (auth.uid() = user_id);

-- Workout sessions
CREATE TABLE public.workout_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  template_id UUID REFERENCES public.workout_templates(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  duration_minutes INTEGER,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.workout_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own sess select" ON public.workout_sessions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own sess insert" ON public.workout_sessions FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own sess update" ON public.workout_sessions FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "own sess delete" ON public.workout_sessions FOR DELETE USING (auth.uid() = user_id);

-- Workout sets
CREATE TABLE public.workout_sets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  session_id UUID NOT NULL REFERENCES public.workout_sessions(id) ON DELETE CASCADE,
  exercise_id UUID NOT NULL REFERENCES public.exercises(id) ON DELETE CASCADE,
  set_number INTEGER NOT NULL DEFAULT 1,
  reps INTEGER NOT NULL DEFAULT 0,
  weight_kg NUMERIC NOT NULL DEFAULT 0,
  rpe NUMERIC,
  is_warmup BOOLEAN NOT NULL DEFAULT false,
  notes TEXT,
  logged_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_workout_sets_user_ex ON public.workout_sets(user_id, exercise_id, logged_at);
ALTER TABLE public.workout_sets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own sets select" ON public.workout_sets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own sets insert" ON public.workout_sets FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own sets update" ON public.workout_sets FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "own sets delete" ON public.workout_sets FOR DELETE USING (auth.uid() = user_id);

-- Personal records
CREATE TABLE public.personal_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  exercise_id UUID NOT NULL REFERENCES public.exercises(id) ON DELETE CASCADE,
  record_type TEXT NOT NULL,
  value NUMERIC NOT NULL,
  reps INTEGER,
  weight_kg NUMERIC,
  set_id UUID REFERENCES public.workout_sets(id) ON DELETE SET NULL,
  achieved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, exercise_id, record_type)
);
ALTER TABLE public.personal_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own pr select" ON public.personal_records FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own pr insert" ON public.personal_records FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own pr update" ON public.personal_records FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "own pr delete" ON public.personal_records FOR DELETE USING (auth.uid() = user_id);

-- Auto-update PRs on new set
CREATE OR REPLACE FUNCTION public.update_personal_records()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  est_1rm NUMERIC;
BEGIN
  IF NEW.is_warmup OR NEW.reps <= 0 OR NEW.weight_kg <= 0 THEN
    RETURN NEW;
  END IF;
  -- Epley formula
  est_1rm := NEW.weight_kg * (1 + NEW.reps::numeric / 30.0);

  -- 1RM estimate
  INSERT INTO public.personal_records(user_id, exercise_id, record_type, value, reps, weight_kg, set_id)
  VALUES (NEW.user_id, NEW.exercise_id, 'est_1rm', est_1rm, NEW.reps, NEW.weight_kg, NEW.id)
  ON CONFLICT (user_id, exercise_id, record_type)
  DO UPDATE SET value = EXCLUDED.value, reps = EXCLUDED.reps, weight_kg = EXCLUDED.weight_kg, set_id = EXCLUDED.set_id, achieved_at = now()
  WHERE personal_records.value < EXCLUDED.value;

  -- max weight
  INSERT INTO public.personal_records(user_id, exercise_id, record_type, value, reps, weight_kg, set_id)
  VALUES (NEW.user_id, NEW.exercise_id, 'max_weight', NEW.weight_kg, NEW.reps, NEW.weight_kg, NEW.id)
  ON CONFLICT (user_id, exercise_id, record_type)
  DO UPDATE SET value = EXCLUDED.value, reps = EXCLUDED.reps, weight_kg = EXCLUDED.weight_kg, set_id = EXCLUDED.set_id, achieved_at = now()
  WHERE personal_records.value < EXCLUDED.value;

  -- max reps
  INSERT INTO public.personal_records(user_id, exercise_id, record_type, value, reps, weight_kg, set_id)
  VALUES (NEW.user_id, NEW.exercise_id, 'max_reps', NEW.reps, NEW.reps, NEW.weight_kg, NEW.id)
  ON CONFLICT (user_id, exercise_id, record_type)
  DO UPDATE SET value = EXCLUDED.value, reps = EXCLUDED.reps, weight_kg = EXCLUDED.weight_kg, set_id = EXCLUDED.set_id, achieved_at = now()
  WHERE personal_records.value < EXCLUDED.value;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_sets_pr AFTER INSERT ON public.workout_sets
FOR EACH ROW EXECUTE FUNCTION public.update_personal_records();
