ALTER TABLE public.health_metrics
  ALTER COLUMN source SET NOT NULL,
  ALTER COLUMN source SET DEFAULT 'manual';

ALTER TABLE public.health_metrics
  ADD CONSTRAINT health_metrics_unique_sync
  UNIQUE (user_id, metric_type, recorded_at, source);
