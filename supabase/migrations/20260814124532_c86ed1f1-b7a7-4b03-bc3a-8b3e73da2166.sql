select cron.schedule(
  'libre-sync-5min',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://jrmpyplugksnpleabtdn.supabase.co/functions/v1/libre-sync',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'CRON_SECRET' limit 1)
    ),
    body := '{}'::jsonb
  );
  $$
);