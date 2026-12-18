-- Jalankan SEKALI di Supabase > SQL Editor. Ganti GANTI_EMAIL_ADMIN dengan email admin kamu (2 tempat).
-- Tabel ini TIDAK bisa dibaca publik, hanya oleh akun admin yang login.
create table if not exists public.control_secrets (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.control_secrets enable row level security;
drop policy if exists "admin kelola rahasia" on public.control_secrets;
create policy "admin kelola rahasia" on public.control_secrets for all to authenticated
  using ((auth.jwt() ->> 'email') = 'muhammadsaidromadhon77@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'muhammadsaidromadhon77@gmail.com');
