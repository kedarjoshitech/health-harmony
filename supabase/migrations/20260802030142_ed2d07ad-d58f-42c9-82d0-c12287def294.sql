CREATE TABLE public.pain_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  body_part TEXT NOT NULL,
  side TEXT,
  pain_level INTEGER NOT NULL,
  pain_type TEXT,
  triggers TEXT,
  action_taken TEXT[] NOT NULL DEFAULT '{}',
  medication TEXT,
  relief_level INTEGER,
  duration_minutes INTEGER,
  notes TEXT,
  occurred_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pain_logs TO authenticated;
GRANT ALL ON public.pain_logs TO service_role;

ALTER TABLE public.pain_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own pain logs" ON public.pain_logs FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can create their own pain logs" ON public.pain_logs FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own pain logs" ON public.pain_logs FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete their own pain logs" ON public.pain_logs FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX pain_logs_user_time_idx ON public.pain_logs (user_id, occurred_at DESC);

CREATE TRIGGER update_pain_logs_updated_at BEFORE UPDATE ON public.pain_logs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();