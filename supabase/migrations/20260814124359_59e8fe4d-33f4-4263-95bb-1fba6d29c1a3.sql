CREATE TABLE public.glucose_readings (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  value_mgdl numeric NOT NULL,
  recorded_at timestamp with time zone NOT NULL,
  trend text,
  source text NOT NULL DEFAULT 'libre',
  notes text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (user_id, recorded_at)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.glucose_readings TO authenticated;
GRANT ALL ON public.glucose_readings TO service_role;
ALTER TABLE public.glucose_readings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own glucose readings" ON public.glucose_readings FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE INDEX idx_glucose_readings_user_time ON public.glucose_readings (user_id, recorded_at DESC);

CREATE TABLE public.glucose_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL UNIQUE,
  low_threshold numeric NOT NULL DEFAULT 70,
  high_threshold numeric NOT NULL DEFAULT 180,
  target_low numeric NOT NULL DEFAULT 70,
  target_high numeric NOT NULL DEFAULT 180,
  alerts_enabled boolean NOT NULL DEFAULT true,
  libre_enabled boolean NOT NULL DEFAULT false,
  last_alert_at timestamp with time zone,
  last_sync_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.glucose_settings TO authenticated;
GRANT ALL ON public.glucose_settings TO service_role;
ALTER TABLE public.glucose_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own glucose settings" ON public.glucose_settings FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER update_glucose_settings_updated_at BEFORE UPDATE ON public.glucose_settings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();