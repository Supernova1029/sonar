-- =====================================================================
-- SONAR — skema database (Supabase / PostgreSQL + PostGIS)
--
-- Cara pakai: Supabase Dashboard → SQL Editor → New query → tempel isi
-- file ini → Run. Aman dijalankan ulang.
--
-- Prinsip keamanan:
--   * RLS aktif di semua tabel. Browser hanya boleh MEMBACA data publik.
--   * Semua penulisan lewat fungsi (RPC) SECURITY DEFINER yang memeriksa
--     sesi, hak akses, dan validasi input di server.
--   * Identitas pelapor/pendukung (UUID sesi anonim) tidak pernah dibuka
--     ke publik; hanya pemiliknya yang bisa melihat relasinya sendiri.
-- =====================================================================

create extension if not exists postgis with schema extensions;

-- ---------------------------------------------------------------------
-- Kode lacak pendek, mis. SNR-7K2QP (tanpa huruf/angka yang mirip: I, O, 0, 1)
-- ---------------------------------------------------------------------
create or replace function public.gen_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result text := 'SNR-';
begin
  for i in 1..5 loop
    result := result || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return result;
end;
$$;

-- ---------------------------------------------------------------------
-- Tabel
-- ---------------------------------------------------------------------
create table if not exists public.categories (
  id     text primary key,
  label  text not null,
  weight numeric(3, 2) not null default 1.0 check (weight between 0.5 and 3),
  sort   int not null default 0
);

create table if not exists public.reports (
  id            uuid primary key default gen_random_uuid(),
  code          text not null unique default public.gen_code(),
  category      text not null references public.categories (id),
  description   text check (char_length(description) <= 500),
  photo_path    text,
  thumb_path    text,
  lat           double precision not null check (lat between -90 and 90),
  lng           double precision not null check (lng between -180 and 180),
  -- Titik geografis untuk pencarian radius (dihitung otomatis dari lat/lng)
  location      extensions.geography(Point, 4326)
                generated always as (extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography) stored,
  status        text not null default 'diterima' check (status in ('diterima', 'diproses', 'selesai')),
  support_count int not null default 0 check (support_count >= 0),
  reopen_count  int not null default 0,
  proof_path    text,
  officer_note  text,
  is_demo       boolean not null default false,
  created_at    timestamptz not null default now(),
  processed_at  timestamptz,
  resolved_at   timestamptz
);
create index if not exists reports_location_idx on public.reports using gist (location);
create index if not exists reports_status_idx on public.reports (status);

-- Siapa pelapornya: dipisah dari tabel laporan agar tidak ikut terbaca publik.
create table if not exists public.report_owners (
  report_id uuid primary key references public.reports (id) on delete cascade,
  user_id   uuid not null references auth.users (id) on delete cascade
);
create index if not exists report_owners_user_idx on public.report_owners (user_id);

-- Satu warga hanya bisa mendukung satu laporan satu kali (primary key gabungan).
create table if not exists public.supports (
  report_id  uuid not null references public.reports (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (report_id, user_id)
);
create index if not exists supports_user_idx on public.supports (user_id);

create table if not exists public.status_events (
  id         bigint generated always as identity primary key,
  report_id  uuid not null references public.reports (id) on delete cascade,
  status     text not null check (status in ('diterima', 'diproses', 'selesai', 'dibuka_kembali')),
  note       text check (char_length(note) <= 500),
  photo_path text,
  actor_name text,
  created_at timestamptz not null default now()
);
create index if not exists status_events_report_idx on public.status_events (report_id, created_at);

create table if not exists public.officers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name    text not null,
  unit    text not null
);

-- ---------------------------------------------------------------------
-- Kategori. Bobot = seberapa cepat laporan "tenggelam".
-- ---------------------------------------------------------------------
insert into public.categories (id, label, weight, sort) values
  ('jalan',      'Jalan rusak / berlubang',        1.5, 1),
  ('kabel',      'Kabel atau tiang membahayakan',  1.5, 2),
  ('pohon',      'Pohon tumbang / rawan tumbang',  1.5, 3),
  ('drainase',   'Saluran air tersumbat / banjir', 1.2, 4),
  ('penerangan', 'Lampu jalan mati',               1.2, 5),
  ('sampah',     'Sampah menumpuk',                1.2, 6),
  ('fasum',      'Fasilitas umum rusak',           1.0, 7),
  ('lainnya',    'Lainnya',                        1.0, 8)
on conflict (id) do update
  set label = excluded.label, weight = excluded.weight, sort = excluded.sort;

-- ---------------------------------------------------------------------
-- Indikator kedalaman (dihitung saat dibaca, jadi selalu terbaru):
--   kedalaman = bobot × (100 m × hari dibiarkan + 400 m × ln(1 + dukungan))
-- Untuk laporan selesai, waktunya berhenti di resolved_at.
-- ---------------------------------------------------------------------
create or replace view public.report_feed
with (security_invoker = on) as
select
  r.id, r.code, r.category, c.label as category_label, c.weight,
  r.description, r.photo_path, r.thumb_path, r.lat, r.lng, r.status,
  r.support_count, r.reopen_count, r.proof_path, r.officer_note, r.is_demo,
  r.created_at, r.processed_at, r.resolved_at,
  round((extract(epoch from (coalesce(r.resolved_at, now()) - r.created_at)) / 86400.0)::numeric, 2) as days_open,
  round(
    c.weight * (
      100 * extract(epoch from (coalesce(r.resolved_at, now()) - r.created_at)) / 86400.0
      + 400 * ln(1 + r.support_count)
    )
  )::int as depth_m
from public.reports r
join public.categories c on c.id = r.category;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.categories    enable row level security;
alter table public.reports       enable row level security;
alter table public.report_owners enable row level security;
alter table public.supports      enable row level security;
alter table public.status_events enable row level security;
alter table public.officers      enable row level security;

drop policy if exists "kategori dibaca publik" on public.categories;
create policy "kategori dibaca publik" on public.categories for select using (true);

drop policy if exists "laporan dibaca publik" on public.reports;
create policy "laporan dibaca publik" on public.reports for select using (true);

drop policy if exists "riwayat status dibaca publik" on public.status_events;
create policy "riwayat status dibaca publik" on public.status_events for select using (true);

drop policy if exists "pelapor melihat laporannya sendiri" on public.report_owners;
create policy "pelapor melihat laporannya sendiri" on public.report_owners
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "pendukung melihat dukungannya sendiri" on public.supports;
create policy "pendukung melihat dukungannya sendiri" on public.supports
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "petugas melihat datanya sendiri" on public.officers;
create policy "petugas melihat datanya sendiri" on public.officers
  for select to authenticated using (user_id = (select auth.uid()));

-- Tidak ada policy insert/update/delete: semua penulisan wajib lewat fungsi di bawah.

-- ---------------------------------------------------------------------
-- Fungsi
-- ---------------------------------------------------------------------
create or replace function public.is_officer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.officers o where o.user_id = auth.uid());
$$;

-- Deteksi Sonar: laporan belum selesai dalam radius p_radius meter (maks. 500 m).
create or replace function public.sonar_scan(
  p_lat double precision,
  p_lng double precision,
  p_radius double precision default 100
)
returns table (
  id uuid, code text, category text, category_label text, description text,
  photo_path text, thumb_path text, lat double precision, lng double precision,
  status text, support_count int, created_at timestamptz, depth_m int, distance_m double precision
)
language sql
stable
set search_path = ''
as $$
  with origin as (
    select extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography as g
  )
  select f.id, f.code, f.category, f.category_label, f.description,
         f.photo_path, f.thumb_path, f.lat, f.lng,
         f.status, f.support_count, f.created_at, f.depth_m,
         extensions.st_distance(r.location, o.g) as distance_m
  from public.reports r
  cross join origin o
  join public.report_feed f on f.id = r.id
  where r.status <> 'selesai'
    and extensions.st_dwithin(r.location, o.g, least(greatest(p_radius, 10), 500))
  order by distance_m
  limit 10;
$$;

create or replace function public.create_report(
  p_category text,
  p_description text,
  p_lat double precision,
  p_lng double precision,
  p_photo_path text,
  p_thumb_path text
)
returns table (id uuid, code text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_code text;
  v_recent int;
begin
  if v_uid is null then
    raise exception 'Sesi tidak ditemukan. Muat ulang halaman lalu coba lagi.';
  end if;
  if not exists (select 1 from public.categories c where c.id = p_category) then
    raise exception 'Kategori tidak dikenal.';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -11.5 and 6.5 or p_lng not between 94 and 141.5 then
    raise exception 'Titik lokasi harus berada di wilayah Indonesia.';
  end if;
  if char_length(coalesce(p_description, '')) > 500 then
    raise exception 'Keterangan maksimal 500 karakter.';
  end if;
  -- Foto wajib, dan harus berada di folder milik pelapor sendiri di storage.
  if p_photo_path is null or split_part(p_photo_path, '/', 1) <> v_uid::text then
    raise exception 'Foto kerusakan wajib diunggah.';
  end if;
  if p_thumb_path is not null and split_part(p_thumb_path, '/', 1) <> v_uid::text then
    raise exception 'Thumbnail tidak valid.';
  end if;
  -- Batas wajar: maksimal 5 laporan per 10 menit per perangkat.
  select count(*) into v_recent
  from public.report_owners o
  join public.reports r on r.id = o.report_id
  where o.user_id = v_uid and r.created_at > now() - interval '10 minutes';
  if v_recent >= 5 then
    raise exception 'Terlalu banyak laporan dalam waktu singkat. Coba lagi beberapa menit lagi.';
  end if;

  insert into public.reports (category, description, lat, lng, photo_path, thumb_path)
  values (p_category, nullif(trim(p_description), ''), p_lat, p_lng, p_photo_path, p_thumb_path)
  returning reports.id, reports.code into v_id, v_code;

  insert into public.report_owners (report_id, user_id) values (v_id, v_uid);
  insert into public.status_events (report_id, status, note, actor_name)
  values (v_id, 'diterima', 'Laporan diterima sistem dan masuk antrean petugas.', 'Sistem Sonar');

  return query select v_id, v_code;
end;
$$;

create or replace function public.support_report(p_report_id uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_status text;
  v_count int;
begin
  if v_uid is null then
    raise exception 'Sesi tidak ditemukan. Muat ulang halaman lalu coba lagi.';
  end if;
  select r.status into v_status from public.reports r where r.id = p_report_id;
  if v_status is null then
    raise exception 'Laporan tidak ditemukan.';
  end if;
  if v_status = 'selesai' then
    raise exception 'Laporan ini sudah selesai ditangani.';
  end if;
  if exists (select 1 from public.report_owners o where o.report_id = p_report_id and o.user_id = v_uid) then
    raise exception 'Ini laporanmu sendiri — kamu sudah terhitung sebagai pelapor.';
  end if;

  insert into public.supports (report_id, user_id) values (p_report_id, v_uid)
  on conflict do nothing;

  if found then
    update public.reports r set support_count = r.support_count + 1
    where r.id = p_report_id
    returning r.support_count into v_count;
  else
    select r.support_count into v_count from public.reports r where r.id = p_report_id;
  end if;
  return v_count;
end;
$$;

create or replace function public.update_status(
  p_report_id uuid,
  p_status text,
  p_note text default null,
  p_proof_path text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_officer public.officers;
  v_current text;
  v_note text := nullif(trim(p_note), '');
begin
  select * into v_officer from public.officers o where o.user_id = v_uid;
  if not found then
    raise exception 'Hanya petugas yang dapat mengubah status laporan.';
  end if;
  if p_status not in ('diproses', 'selesai') then
    raise exception 'Status tidak valid.';
  end if;
  select r.status into v_current from public.reports r where r.id = p_report_id for update;
  if v_current is null then
    raise exception 'Laporan tidak ditemukan.';
  end if;
  if v_current = 'selesai' then
    raise exception 'Laporan sudah berstatus selesai.';
  end if;
  if v_current = p_status then
    raise exception 'Laporan sudah berstatus %.', p_status;
  end if;
  -- Selesai wajib disertai foto bukti milik petugas itu sendiri.
  if p_status = 'selesai' and (p_proof_path is null or split_part(p_proof_path, '/', 1) <> v_uid::text) then
    raise exception 'Foto bukti penanganan wajib diunggah untuk menandai selesai.';
  end if;

  update public.reports r set
    status       = p_status,
    processed_at = coalesce(r.processed_at, now()),
    resolved_at  = case when p_status = 'selesai' then now() else null end,
    proof_path   = case when p_status = 'selesai' then p_proof_path else r.proof_path end,
    officer_note = coalesce(v_note, r.officer_note)
  where r.id = p_report_id;

  insert into public.status_events (report_id, status, note, photo_path, actor_name)
  values (
    p_report_id,
    p_status,
    coalesce(v_note, case when p_status = 'selesai' then 'Perbaikan selesai.' else 'Laporan sedang ditindaklanjuti.' end),
    case when p_status = 'selesai' then p_proof_path end,
    v_officer.name || ' · ' || v_officer.unit
  );
end;
$$;

-- Warga (pelapor/pendukung) bisa membuka kembali laporan yang ditandai selesai
-- padahal belum beres. Kedalamannya lanjut dihitung dari tanggal lapor awal.
create or replace function public.reopen_report(p_report_id uuid, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_status text;
begin
  if v_uid is null then
    raise exception 'Sesi tidak ditemukan.';
  end if;
  if not exists (select 1 from public.report_owners o where o.report_id = p_report_id and o.user_id = v_uid)
     and not exists (select 1 from public.supports s where s.report_id = p_report_id and s.user_id = v_uid) then
    raise exception 'Hanya pelapor atau pendukung yang bisa membuka kembali laporan ini.';
  end if;
  select r.status into v_status from public.reports r where r.id = p_report_id for update;
  if v_status is distinct from 'selesai' then
    raise exception 'Hanya laporan berstatus Selesai yang bisa dibuka kembali.';
  end if;

  update public.reports r
  set status = 'diproses', resolved_at = null, reopen_count = r.reopen_count + 1
  where r.id = p_report_id;

  insert into public.status_events (report_id, status, note, actor_name)
  values (p_report_id, 'dibuka_kembali',
          coalesce(nullif(trim(p_note), ''), 'Warga melaporkan masalah belum beres.'), 'Warga');
end;
$$;

-- Laporan yang dikirim / didukung oleh sesi ini (dibatasi RLS ke milik sendiri).
create or replace function public.my_reports()
returns table (report_id uuid, relation text)
language sql
stable
set search_path = ''
as $$
  select o.report_id, 'pelapor'::text from public.report_owners o where o.user_id = auth.uid()
  union all
  select s.report_id, 'pendukung'::text from public.supports s where s.user_id = auth.uid();
$$;

-- Fungsi penulisan hanya untuk pengguna yang punya sesi (termasuk sesi anonim).
revoke execute on function public.create_report(text, text, double precision, double precision, text, text) from public, anon;
revoke execute on function public.support_report(uuid) from public, anon;
revoke execute on function public.update_status(uuid, text, text, text) from public, anon;
revoke execute on function public.reopen_report(uuid, text) from public, anon;
grant execute on function public.create_report(text, text, double precision, double precision, text, text) to authenticated;
grant execute on function public.support_report(uuid) to authenticated;
grant execute on function public.update_status(uuid, text, text, text) to authenticated;
grant execute on function public.reopen_report(uuid, text) to authenticated;

-- ---------------------------------------------------------------------
-- Storage foto: publik untuk dibaca, unggah hanya ke folder milik sendiri.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "foto: unggah ke folder sendiri" on storage.objects;
create policy "foto: unggah ke folder sendiri" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid()::text));

-- ---------------------------------------------------------------------
-- Realtime: halaman publik ikut berubah saat petugas memperbarui status.
-- ---------------------------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table public.reports;
exception
  when duplicate_object then null;
end;
$$;

-- ---------------------------------------------------------------------
-- Daftarkan akun demo petugas (buat dulu usernya di Authentication → Users).
-- ---------------------------------------------------------------------
insert into public.officers (user_id, name, unit)
select u.id, 'Petugas Demo', 'Unit Pemeliharaan Fasilitas'
from auth.users u
where u.email = 'petugas@sonar.test'
on conflict (user_id) do nothing;

select
  (select count(*) from public.categories) as kategori,
  (select count(*) from public.officers) as petugas_terdaftar;
