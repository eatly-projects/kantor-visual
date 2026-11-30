-- =====================================================================================================
-- Kantor Visual: papan tugas online (schema terpisah "kantor_visual" di Supabase kantor yang sudah ada)
-- Dijalankan Lutfi sendiri di Supabase -> SQL Editor. Aman dijalankan berulang (idempoten).
-- TIDAK menyentuh tabel di schema lain. TIDAK memakai Supabase Auth: akun disimpan di kantor_visual.akun,
-- kata sandi diatur lewat "npm run akun" (yang disimpan hanya hash-nya). Berkas ini tidak berisi kata sandi/hash.
-- =====================================================================================================

create schema if not exists kantor_visual;

-- ---------- 1. Role khusus penonton website ----------
-- Token realtime yang diterbitkan website memakai role ini (BUKAN "authenticated"), jadi penonton papan tidak ikut
-- mendapat akses ke tabel aplikasi kantor lain yang terbuka untuk "authenticated".
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'kantor_visual_penonton') then
    create role kantor_visual_penonton nologin noinherit;
  end if;
end $$;
grant kantor_visual_penonton to authenticator; -- supaya API Supabase bisa memakai role ini dari token

-- ---------- 2. Tabel ----------
-- Akun yang boleh melihat website (hanya dibaca/ditulis server dengan kunci service).
create table if not exists kantor_visual.akun (
  id          uuid primary key default gen_random_uuid(),
  email       text not null unique check (email = lower(email) and position('@' in email) > 1),
  nama        text not null,
  peran       text not null default 'penonton',
  hash_sandi  text,                                   -- diisi "npm run akun"; kosong = belum bisa masuk
  aktif       boolean not null default true,
  catatan     text,
  dibuat      timestamptz not null default now(),
  diubah      timestamptz not null default now()
);

-- Keadaan papan terkini: SATU baris (id = 'utama'), ditulis pengirim papan dari PC kantor.
create table if not exists kantor_visual.papan (
  id           text primary key default 'utama' check (id = 'utama'),
  isi          jsonb not null default '{}'::jsonb,    -- tugas, status, pelaksana/peminta, keterangan singkat, jeda, project
  waktu_papan  timestamptz,                           -- kapan Mandor terakhir menulis papan
  diperbarui   timestamptz not null default now(),    -- kapan isi papan terakhir berubah
  detak        timestamptz not null default now()     -- tanda PC menyala, diperbarui tiap 1 menit
);

-- Catatan percobaan masuk (untuk membatasi tebak-tebakan kata sandi). Dibersihkan otomatis setelah 1 hari.
create table if not exists kantor_visual.percobaan_masuk (
  id        bigint generated always as identity primary key,
  email     text,
  ip_hash   text,
  berhasil  boolean not null default false,
  waktu     timestamptz not null default now()
);
create index if not exists percobaan_masuk_email_waktu on kantor_visual.percobaan_masuk (email, waktu);
create index if not exists percobaan_masuk_ip_waktu on kantor_visual.percobaan_masuk (ip_hash, waktu);

-- ---------- 3. Isi awal akun (TANPA kata sandi) ----------
insert into kantor_visual.akun (email, nama, peran, catatan) values
  ('martin@boomboo.id',     'Pak Martin', 'bos',     null),
  ('lutfi@boomboo.id',      'Lutfi',      'pemilik', 'pemilik sistem'),
  ('keisha@cantik.banget',  'Keisha',     'penonton', null),
  ('sementara@boomboo.id',  'Akun tes',   'tes',     'akun tes, nanti dihapus')
on conflict (email) do update set nama = excluded.nama, peran = excluded.peran, catatan = excluded.catatan;

-- ---------- 4. Keamanan baris (RLS) ----------
alter table kantor_visual.akun enable row level security;
alter table kantor_visual.papan enable row level security;
alter table kantor_visual.percobaan_masuk enable row level security;
-- akun & percobaan_masuk: TANPA policy = tidak bisa dibaca siapa pun kecuali kunci service.

-- Boleh melihat papan = email di token ada di kantor_visual.akun, aktif, dan kata sandinya sudah diatur.
-- security definer: penonton tidak perlu (dan tidak boleh) membaca tabel akun yang berisi hash.
create or replace function kantor_visual.boleh_lihat()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from kantor_visual.akun a
    where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
      and a.aktif
      and a.hash_sandi is not null
  );
$$;
revoke all on function kantor_visual.boleh_lihat() from public, anon, authenticated;
grant execute on function kantor_visual.boleh_lihat() to kantor_visual_penonton;

drop policy if exists "penonton membaca papan" on kantor_visual.papan;
create policy "penonton membaca papan" on kantor_visual.papan
  for select to kantor_visual_penonton
  using (kantor_visual.boleh_lihat());
-- Tidak ada policy insert/update/delete: menulis hanya lewat kunci service (service_role melewati RLS).

-- ---------- 5. Hak akses ----------
revoke all on schema kantor_visual from public, anon, authenticated;
revoke all on all tables in schema kantor_visual from public, anon, authenticated;
grant usage on schema kantor_visual to service_role, kantor_visual_penonton;
grant all on all tables in schema kantor_visual to service_role;
grant usage, select on all sequences in schema kantor_visual to service_role;
grant select on kantor_visual.papan to kantor_visual_penonton;

-- ---------- 6. Realtime: perubahan papan dikirim langsung ke website ----------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'kantor_visual' and tablename = 'papan'
  ) then
    alter publication supabase_realtime add table kantor_visual.papan;
  end if;
end $$;

-- ---------- 7. Langkah setelah ini ----------
-- Jalankan supabase/kantor_visual_rpc.sql (fungsi public.kv_*): schema kantor_visual TIDAK perlu dibuka di
-- "Exposed schemas". (Lihat docs/PASANG.md untuk langkah lengkap.)

-- ---------- Cek cepat (boleh dijalankan untuk memastikan) ----------
-- select email, nama, peran, aktif, hash_sandi is not null as sandi_sudah_diatur from kantor_visual.akun;
-- select id, diperbarui, detak from kantor_visual.papan;
