
CREATE TABLE public.google_health_tokens (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  access_token TEXT NOT NULL,
  refresh_token TEXT NOT NULL,
  scope TEXT,
  token_type TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  last_sync_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT ALL ON public.google_health_tokens TO service_role;
GRANT SELECT, DELETE ON public.google_health_tokens TO authenticated;

ALTER TABLE public.google_health_tokens ENABLE ROW LEVEL SECURITY;

-- Users may see/delete (disconnect) their own row, but not insert/update tokens directly.
CREATE POLICY "Users can view own google health tokens"
  ON public.google_health_tokens FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can disconnect own google health tokens"
  ON public.google_health_tokens FOR DELETE
  USING (auth.uid() = user_id);

CREATE TRIGGER update_google_health_tokens_updated_at
  BEFORE UPDATE ON public.google_health_tokens
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
