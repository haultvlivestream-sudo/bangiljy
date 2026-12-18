-- ============================================================
-- JADWAL LIVE OTOMATIS. Jalankan SEKALI di Supabase > SQL Editor.
-- Ganti GANTI_EMAIL_ADMIN dengan email admin kamu (2 tempat).
-- Syarat: control-secrets.sql sudah dijalankan dan Token GitHub sudah disimpan di /control.
-- ============================================================
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

create table if not exists public.live_schedules (
  id uuid primary key default gen_random_uuid(),
  repo text not null,
  workflow_id bigint not null,
  workflow_file text,
  title text,
  ref text not null default 'main',
  inputs jsonb not null default '{}'::jsonb,
  run_at timestamptz not null,
  status text not null default 'menunggu',
  error text,
  req_id bigint,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.live_schedules enable row level security;
drop policy if exists "admin kelola jadwal" on public.live_schedules;
create policy "admin kelola jadwal" on public.live_schedules for all to authenticated
  using ((auth.jwt() ->> 'email') = 'muhammadsaidromadhon77@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'muhammadsaidromadhon77@gmail.com');

create or replace function public.run_due_live_schedules() returns void
language plpgsql security definer set search_path = public as $fn$
declare r record; tok text; rid bigint;
begin
  select data ->> 'token' into tok from public.control_secrets where id = 'github';
  if tok is not null and tok <> '' then
    for r in select * from public.live_schedules
             where status = 'menunggu' and run_at <= now()
             order by run_at limit 20 for update skip locked
    loop
      if r.run_at < now() - interval '30 minutes' then
        update public.live_schedules set status = 'terlewat', inputs = '{}'::jsonb where id = r.id;
      else
        select net.http_post(
          url := 'https://api.github.com/repos/' || r.repo || '/actions/workflows/' || r.workflow_id::text || '/dispatches',
          headers := jsonb_build_object('Authorization', 'Bearer ' || tok, 'Accept', 'application/vnd.github+json',
                                        'X-GitHub-Api-Version', '2022-11-28', 'User-Agent', 'ihya7tv-scheduler',
                                        'Content-Type', 'application/json'),
          body := jsonb_build_object('ref', r.ref, 'inputs', r.inputs)
        ) into rid;
        update public.live_schedules set status = 'dikirim', req_id = rid, sent_at = now(), inputs = '{}'::jsonb where id = r.id;
      end if;
    end loop;
  end if;
  -- cek hasil pengiriman ke GitHub (204 = berhasil)
  update public.live_schedules s
     set status = case when h.status_code = 204 then 'berhasil' else 'gagal' end,
         error = case when h.status_code = 204 then null
                      else left(coalesce(h.error_msg, h.content::text, 'HTTP ' || h.status_code::text), 300) end
    from net._http_response h
   where s.status = 'dikirim' and s.req_id = h.id;
end
$fn$;

revoke all on function public.run_due_live_schedules() from public, anon, authenticated;

do $$ begin perform cron.unschedule('ihya-live-scheduler'); exception when others then null; end $$;
select cron.schedule('ihya-live-scheduler', '* * * * *', 'select public.run_due_live_schedules();');
