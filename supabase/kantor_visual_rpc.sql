-- =====================================================================================================
-- Kantor Visual: pintu akses lewat FUNGSI di schema "public" (tambahan untuk kantor_visual.sql)
--
-- Kenapa: schema kantor_visual tidak bisa ditambahkan ke "Exposed schemas" (Data API) karena akun Lutfi tidak punya
-- izin mengubah pengaturan API. Yang terbuka hanya "public". Jadi website dan PC kantor tidak lagi membaca tabel
-- kantor_visual langsung, tetapi memanggil fungsi public.kv_* di bawah ini (lewat /rest/v1/rpc/kv_...).
--
-- Keamanan:
--   - Semua fungsi SECURITY DEFINER dengan search_path dikunci kosong (semua nama tabel ditulis lengkap).
--   - Hak menjalankan HANYA untuk service_role (kunci rahasia yang ada di PC kantor dan Vercel).
--     public, anon, authenticated dicabut: orang yang hanya punya kunci publik tidak bisa memanggilnya.
--   - Penonton website tidak butuh fungsi ini: papan dibaca lewat server Vercel (/api/papan, kunci service) dan
--     perubahan seketika lewat Supabase Realtime (tidak butuh Exposed schemas, tetap dijaga RLS kantor_visual).
--
-- Syarat: kantor_visual.sql sudah dijalankan. Dijalankan Lutfi di Supabase -> SQL Editor. Aman dijalankan berulang.
-- TIDAK mengubah tabel, data, atau schema lain. Berkas ini tidak berisi kata sandi/hash.
-- =====================================================================================================

-- ---------- 1. Papan ----------

-- Tulis isi papan + detak (satu baris id = 'utama'). Dipakai pengirim papan di PC kantor.
create or replace function public.kv_papan_simpan(p_isi jsonb, p_diperbarui timestamptz, p_waktu_papan timestamptz, p_detak timestamptz)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into kantor_visual.papan (id, isi, diperbarui, waktu_papan, detak)
  values ('utama', coalesce(p_isi, '{}'::jsonb), coalesce(p_diperbarui, now()), p_waktu_papan, coalesce(p_detak, now()))
  on conflict (id) do update
    set isi = excluded.isi, diperbarui = excluded.diperbarui, waktu_papan = excluded.waktu_papan, detak = excluded.detak;
$$;

-- Detak saja (tanda PC kantor menyala, tiap 1 menit). Hasil: true kalau baris papan sudah ada.
create or replace function public.kv_papan_detak(p_detak timestamptz)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update kantor_visual.papan set detak = coalesce(p_detak, now()) where id = 'utama';
  return found;
end;
$$;

-- Baca papan: { isi, diperbarui, detak, waktu_papan } atau null kalau belum pernah dikirim. Dipakai /api/papan.
create or replace function public.kv_papan_baca()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('isi', p.isi, 'diperbarui', p.diperbarui, 'detak', p.detak, 'waktu_papan', p.waktu_papan)
  from kantor_visual.papan p
  where p.id = 'utama';
$$;

-- ---------- 2. Akun ----------

-- Satu akun berdasarkan email (termasuk hash, hanya untuk server): { id, email, nama, peran, hash_sandi, aktif } atau null.
create or replace function public.kv_akun_ambil(p_email text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('id', a.id, 'email', a.email, 'nama', a.nama, 'peran', a.peran, 'hash_sandi', a.hash_sandi, 'aktif', a.aktif)
  from kantor_visual.akun a
  where a.email = lower(trim(coalesce(p_email, '')));
$$;

-- Semua akun TANPA hash: [{ email, nama, peran, aktif, sandi_diatur, dibuat }], urut dari yang paling lama.
create or replace function public.kv_akun_daftar()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'email', a.email, 'nama', a.nama, 'peran', a.peran, 'aktif', a.aktif,
    'sandi_diatur', a.hash_sandi is not null, 'dibuat', a.dibuat
  ) order by a.dibuat, a.email), '[]'::jsonb)
  from kantor_visual.akun a;
$$;

-- Tambah akun atau perbarui nama/peran (akun jadi aktif). Hash sandi tidak disentuh. Hasil: true kalau akun baru.
create or replace function public.kv_akun_simpan(p_email text, p_nama text, p_peran text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_baru boolean;
begin
  v_baru := not exists (select 1 from kantor_visual.akun where email = v_email);
  insert into kantor_visual.akun (email, nama, peran, aktif, diubah)
  values (v_email, left(trim(p_nama), 60), left(lower(trim(p_peran)), 30), true, now())
  on conflict (email) do update
    set nama = excluded.nama, peran = excluded.peran, aktif = true, diubah = now();
  return v_baru;
end;
$$;

-- Simpan hash sandi baru (sesi lama akun itu otomatis berhenti). Hasil: true kalau akunnya ada.
create or replace function public.kv_akun_atur_sandi(p_email text, p_hash_sandi text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_hash_sandi is null or p_hash_sandi not like 'scrypt$%' then
    raise exception 'hash sandi tidak sah';
  end if;
  update kantor_visual.akun set hash_sandi = p_hash_sandi, diubah = now() where email = lower(trim(coalesce(p_email, '')));
  return found;
end;
$$;

-- Aktifkan / nonaktifkan akun tanpa menghapus. Hasil: true kalau akunnya ada.
create or replace function public.kv_akun_atur_aktif(p_email text, p_aktif boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update kantor_visual.akun set aktif = coalesce(p_aktif, false), diubah = now() where email = lower(trim(coalesce(p_email, '')));
  return found;
end;
$$;

-- Hapus akun. Hasil: true kalau ada yang terhapus.
create or replace function public.kv_akun_hapus(p_email text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from kantor_visual.akun where email = lower(trim(coalesce(p_email, '')));
  return found;
end;
$$;

-- ---------- 3. Percobaan masuk (batas tebak-tebakan kata sandi) ----------

-- Jumlah percobaan GAGAL sejak p_sejak: { email: n, ip: n }.
create or replace function public.kv_percobaan_hitung(p_email text, p_ip_hash text, p_sejak timestamptz)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'email', (select count(*) from kantor_visual.percobaan_masuk m where not m.berhasil and m.email = p_email and m.waktu >= p_sejak),
    'ip',    (select count(*) from kantor_visual.percobaan_masuk m where not m.berhasil and m.ip_hash = p_ip_hash and m.waktu >= p_sejak)
  );
$$;

-- Catat satu percobaan masuk, sekalian buang catatan yang lebih dari 1 hari.
create or replace function public.kv_percobaan_catat(p_email text, p_ip_hash text, p_berhasil boolean)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from kantor_visual.percobaan_masuk where waktu < now() - interval '1 day';
  insert into kantor_visual.percobaan_masuk (email, ip_hash, berhasil) values (left(p_email, 200), left(p_ip_hash, 64), coalesce(p_berhasil, false));
$$;

-- ---------- 4. Hak menjalankan: HANYA service_role ----------
revoke all on function public.kv_papan_simpan(jsonb, timestamptz, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.kv_papan_detak(timestamptz) from public, anon, authenticated;
revoke all on function public.kv_papan_baca() from public, anon, authenticated;
revoke all on function public.kv_akun_ambil(text) from public, anon, authenticated;
revoke all on function public.kv_akun_daftar() from public, anon, authenticated;
revoke all on function public.kv_akun_simpan(text, text, text) from public, anon, authenticated;
revoke all on function public.kv_akun_atur_sandi(text, text) from public, anon, authenticated;
revoke all on function public.kv_akun_atur_aktif(text, boolean) from public, anon, authenticated;
revoke all on function public.kv_akun_hapus(text) from public, anon, authenticated;
revoke all on function public.kv_percobaan_hitung(text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.kv_percobaan_catat(text, text, boolean) from public, anon, authenticated;

grant execute on function public.kv_papan_simpan(jsonb, timestamptz, timestamptz, timestamptz) to service_role;
grant execute on function public.kv_papan_detak(timestamptz) to service_role;
grant execute on function public.kv_papan_baca() to service_role;
grant execute on function public.kv_akun_ambil(text) to service_role;
grant execute on function public.kv_akun_daftar() to service_role;
grant execute on function public.kv_akun_simpan(text, text, text) to service_role;
grant execute on function public.kv_akun_atur_sandi(text, text) to service_role;
grant execute on function public.kv_akun_atur_aktif(text, boolean) to service_role;
grant execute on function public.kv_akun_hapus(text) to service_role;
grant execute on function public.kv_percobaan_hitung(text, text, timestamptz) to service_role;
grant execute on function public.kv_percobaan_catat(text, text, boolean) to service_role;

-- Supaya Data API langsung mengenali fungsi baru (tanpa menunggu).
notify pgrst, 'reload schema';

-- ---------- Cek cepat (boleh dijalankan untuk memastikan) ----------
-- Hasil yang benar: 11 baris, kolom "anon_boleh" dan "authenticated_boleh" semuanya false, "service_boleh" true.
-- select p.proname,
--        has_function_privilege('anon', p.oid, 'execute') as anon_boleh,
--        has_function_privilege('authenticated', p.oid, 'execute') as authenticated_boleh,
--        has_function_privilege('service_role', p.oid, 'execute') as service_boleh
-- from pg_proc p join pg_namespace n on n.oid = p.pronamespace
-- where n.nspname = 'public' and p.proname like 'kv\_%' order by 1;
