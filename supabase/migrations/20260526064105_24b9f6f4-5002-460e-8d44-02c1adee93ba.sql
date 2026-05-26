
CREATE TABLE public.food_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'other',
  veg_type TEXT NOT NULL DEFAULT 'veg',
  default_serving TEXT,
  notes TEXT,
  is_preset BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.food_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own food_items select" ON public.food_items FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own food_items insert" ON public.food_items FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own food_items update" ON public.food_items FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "own food_items delete" ON public.food_items FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER trg_food_items_updated_at BEFORE UPDATE ON public.food_items
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.food_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  food_item_id UUID,
  food_name TEXT NOT NULL,
  meal_type TEXT NOT NULL DEFAULT 'adhoc',
  quantity TEXT,
  source TEXT NOT NULL DEFAULT 'home',
  restaurant_name TEXT,
  veg_type TEXT NOT NULL DEFAULT 'veg',
  calories NUMERIC,
  protein_g NUMERIC,
  consumed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.food_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own food_logs select" ON public.food_logs FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own food_logs insert" ON public.food_logs FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own food_logs update" ON public.food_logs FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "own food_logs delete" ON public.food_logs FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER trg_food_logs_updated_at BEFORE UPDATE ON public.food_logs
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_food_logs_user_consumed ON public.food_logs(user_id, consumed_at DESC);
CREATE INDEX idx_food_items_user ON public.food_items(user_id);
