
-- Water intake logs
CREATE TABLE public.water_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  amount_ml INTEGER NOT NULL,
  logged_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.water_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own water logs" ON public.water_logs FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create their own water logs" ON public.water_logs FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete their own water logs" ON public.water_logs FOR DELETE USING (auth.uid() = user_id);

CREATE INDEX idx_water_logs_user_date ON public.water_logs (user_id, logged_at);

-- Water tracking settings
CREATE TABLE public.water_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  daily_goal_ml INTEGER NOT NULL DEFAULT 3000,
  reminder_interval_minutes INTEGER NOT NULL DEFAULT 60,
  reminder_start_time TIME NOT NULL DEFAULT '07:00',
  reminder_end_time TIME NOT NULL DEFAULT '22:00',
  reminders_enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.water_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own water settings" ON public.water_settings FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create their own water settings" ON public.water_settings FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own water settings" ON public.water_settings FOR UPDATE USING (auth.uid() = user_id);

CREATE TRIGGER update_water_settings_updated_at
  BEFORE UPDATE ON public.water_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
