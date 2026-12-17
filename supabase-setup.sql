-- Jalankan SEKALI di Supabase > SQL Editor. Ganti GANTI_EMAIL_ADMIN dengan email admin kamu (3 tempat).

create table if not exists public.site_content (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.site_content enable row level security;

drop policy if exists "baca publik" on public.site_content;
create policy "baca publik" on public.site_content for select using (true);

drop policy if exists "admin tulis" on public.site_content;
create policy "admin tulis" on public.site_content for all to authenticated
  using ((auth.jwt() ->> 'email') = 'GANTI_EMAIL_ADMIN')
  with check ((auth.jwt() ->> 'email') = 'GANTI_EMAIL_ADMIN');

-- Tempat simpan foto
insert into storage.buckets (id, name, public) values ('portfolio', 'portfolio', true)
  on conflict (id) do nothing;

drop policy if exists "foto baca publik" on storage.objects;
create policy "foto baca publik" on storage.objects for select using (bucket_id = 'portfolio');

drop policy if exists "foto admin tulis" on storage.objects;
create policy "foto admin tulis" on storage.objects for all to authenticated
  using (bucket_id = 'portfolio' and (auth.jwt() ->> 'email') = 'GANTI_EMAIL_ADMIN')
  with check (bucket_id = 'portfolio' and (auth.jwt() ->> 'email') = 'GANTI_EMAIL_ADMIN');
