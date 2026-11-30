# Memasang papan tugas online (Supabase kantor + Vercel)

Hasil akhirnya: Pak Martin, Lutfi, dan Keisha bisa membuka papan tugas dari HP/laptop mana pun, papan berubah sendiri,
dan kalau PC kantor mati website tetap terbuka dengan tanda "Kantor sedang mati sejak …".

Ikuti langkah ini berurutan. Semua langkah dilakukan Lutfi sendiri.

## 1. Jalankan SQL di Supabase kantor

1. Buka https://supabase.com/dashboard, pilih project Supabase **kantor** (yang dipakai POS, Marketing Dashboard, dll.).
2. Klik **SQL Editor** di menu kiri, lalu **New query**.
3. Buka berkas `supabase/kantor_visual.sql` (di folder kantor-visual) dengan Notepad, salin semua isinya, tempel ke SQL
   Editor.
4. Klik **Run**.

Tanda berhasil: muncul tulisan **Success. No rows returned**. Berkas ini hanya membuat schema baru `kantor_visual`;
tabel aplikasi lain tidak disentuh. Aman dijalankan ulang.

## 2. Buka schema `kantor_visual` untuk API

1. Klik **Project Settings** (ikon roda gigi) lalu **Data API**.
2. Di kotak **Exposed schemas**, tambahkan `kantor_visual` (jangan hapus yang sudah ada).
3. Klik **Save**.

Tanda berhasil: `kantor_visual` ikut tampil di daftar Exposed schemas.

## 3. Catat 4 nilai dari Supabase

Masih di **Project Settings**:
1. **Data API** → salin **Project URL** (contoh `https://abcd.supabase.co`).
2. **API Keys** → salin kunci **anon / publishable** (kunci publik).
3. **API Keys** → salin kunci **service_role / secret** (kunci rahasia, jangan dibagikan).
4. **JWT Keys** → tab **Legacy JWT Secret** → salin **JWT Secret**.
   Kalau tab itu tidak ada, lewati: website tetap jalan, papan diperbarui tiap 3 detik (bukan seketika).

Simpan sementara di tempat aman milik Lutfi (jangan di chat bot).

## 4. Isi berkas `.env` di PC kantor

1. Buka folder `C:\projects\kantor-digital\kantor-visual`.
2. Salin berkas `.env.example`, ganti namanya menjadi `.env`.
3. Buka `.env` dengan Notepad, isi dua baris ini dengan nilai dari langkah 3:
   - `KV_SUPABASE_URL=` → Project URL
   - `KV_SUPABASE_SERVICE_KEY=` → kunci service_role / secret
4. Simpan.

Berkas `.env` tidak ikut ke git (sudah diatur).

## 5. Pasang paket baru

Buka **PowerShell**, ketik:

```
cd C:\projects\kantor-digital\kantor-visual
npm install
```

Tanda berhasil: muncul `added … packages` tanpa tulisan `ERR!`.

## 6. Atur kata sandi 4 akun

Masih di PowerShell yang sama, ketik satu per satu, lalu ketik kata sandinya (layar tidak menampilkan apa pun saat
mengetik, itu normal) dua kali:

```
npm run akun -- ganti-sandi martin@boomboo.id
npm run akun -- ganti-sandi lutfi@boomboo.id
npm run akun -- ganti-sandi keisha@cantik.banget
npm run akun -- ganti-sandi sementara@boomboo.id
```

Saran kata sandi kuat: minimal 10 huruf, gabungan 3-4 kata acak dengan tanda hubung, berbeda untuk tiap orang.

Tanda berhasil: ketik `npm run akun -- daftar`, keempat akun bertuliskan **kata sandi sudah diatur**.

## 7. Nyalakan pengirim papan di PC kantor

```
npm run kirim-supabase
```

Tanda berhasil: dalam beberapa detik muncul `papan terkirim (… tugas)`. Biarkan jendela ini terbuka (nanti Kimpul
memasangnya ke Satpam supaya menyala sendiri saat PC hidup).

## 8. Hubungkan ke Vercel

1. Buka https://vercel.com/new, pilih repo **kantor-visual**, klik **Import**.
2. Framework terdeteksi **Vite**; biarkan Build Command dan Output Directory sesuai `vercel.json`.
3. Buka **Environment Variables**, isi 4 baris:
   - `KV_SUPABASE_URL` → Project URL
   - `KV_SUPABASE_SERVICE_KEY` → kunci service_role / secret
   - `KV_SUPABASE_ANON_KEY` → kunci anon / publishable
   - `KV_SUPABASE_JWT_SECRET` → JWT Secret (kosongkan kalau tidak ada di langkah 3)
4. Klik **Deploy**.

## 9. Tanda semuanya berhasil

1. Buka alamat dari Vercel (contoh `https://kantor-visual.vercel.app`): muncul halaman **Masuk**.
2. Masuk dengan `lutfi@boomboo.id`: muncul kotak hijau **Kantor menyala** dan daftar tugas.
3. Biarkan terbuka, lalu buat perubahan kecil di papan (misalnya kirim tugas lewat Kimpul): kartu baru muncul sendiri
   tanpa memuat ulang.
4. Buka juga dari HP: tampil kartu tugas dan status per project; tombol **Tampilkan adegan kantor** membuka gambar
   kantornya.
5. Tutup jendela `npm run kirim-supabase`, tunggu 3-4 menit: website menampilkan kotak merah **Kantor sedang mati
   sejak …**. Nyalakan lagi, kotak kembali hijau.

Kalau masuk ditolak 5 kali berturut-turut, akun/alamat itu dikunci 15 menit (pengaman tebak-tebakan kata sandi).
