select cron.unschedule('libre-sync-5min');
select cron.schedule(
  'libre-sync-5min',
  '*/5 * * * *',
  $$
  select net.http_post(
    url:='https://jrmpyplugksnpleabtdn.supabase.co/functions/v1/libre-sync',
    headers:='{"Content-Type":"application/json","x-cron-secret":"56f67d95dd86b845d91cba5eb79725c252b5fa719b215a71"}'::jsonb,
    body:='{}'::jsonb) as request_id;
  $$
);