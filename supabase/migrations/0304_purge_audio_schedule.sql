-- 파트3: 30일이 지난 녹음을 하루 한 번 지운다 (한국 시각 03:17)
-- Vault에 project_url과 cron_secret을 넣어야 동작한다. 없으면 아무 일도 하지 않는다. (README 참고)
create extension if not exists pg_cron;
create extension if not exists pg_net;

create function public.run_purge_audio() returns void
language plpgsql security definer set search_path = '' as $$
declare
  base_url text := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url');
  secret text := (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret');
begin
  if base_url is null or secret is null then return; end if;
  perform net.http_post(
    url := rtrim(base_url, '/') || '/functions/v1/purge-audio',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000);
end $$;
revoke execute on function public.run_purge_audio() from public, anon, authenticated;

select cron.schedule('purge-audio-daily', '17 18 * * *', 'select public.run_purge_audio()');
