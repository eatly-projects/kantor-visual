# Memasang papan tugas online (Supabase kantor + Vercel)

Hasil akhirnya: Pak Martin, Lutfi, dan Keisha bisa membuka papan tugas dari HP/laptop mana pun, papan berubah sendiri,
dan kalau PC kantor mati website tetap terbuka dengan tanda "Kantor sedang mati sejak …".

Semua langkah dilakukan Lutfi sendiri, berurutan. Berkas `supabase/kantor_visual.sql` **sudah dijalankan** (30 Nov),
jadi mulai dari langkah 1 di bawah. Pengaturan "Exposed schemas" **tidak perlu** lagi.

Perintah diketik di jendela **PowerShell** (bukan Git Bash), di folder kantor-visual:

```
cd C:\projects\kantor-digital\kantor-visual
```

## 1. Jalankan `kantor_visual_rpc.sql` di Supabase kantor

1. Buka https://supabase.com/dashboard, pilih project Supabase **kantor**, klik **SQL Editor**, lalu **New query**.
2. Buka berkas `supabase\kantor_visual_rpc.sql` dengan Notepad, salin semua isinya, tempel ke SQL Editor.
3. Klik **Run**.

Tanda berhasil: muncul **Success. No rows returned**. Berkas ini hanya menambah fungsi `kv_…` yang hanya bisa dipakai
kunci rahasia; tabel aplikasi lain tidak disentuh. Aman dijalankan ulang.

## 2. Salin kunci Supabase dari boomboo-operations

```
npm run salin-env -- --vercel
```

Program ini mengambil kunci Supabase kantor dari `C:\projects\boomboo-operations`, lalu menulis berkas `.env` dan
`.env.vercel` di folder kantor-visual. Layar hanya menampilkan **nama** variabel, tidak pernah isinya.

Tanda berhasil: baris `ditemukan` untuk `KV_SUPABASE_URL` dan `KV_SUPABASE_SERVICE_KEY`, lalu
`Ditulis: …\.env` dan `Ditulis: …\.env.vercel`.
- `KV_SUPABASE_ANON_KEY` atau `KV_SUPABASE_JWT_SECRET` **TIDAK ditemukan**: tidak apa-apa. Website tetap jalan, hanya
  papannya diperbarui tiap 3 detik (bukan seketika).
- Muncul **DITOLAK**: tidak ada berkas yang ditulis. Kirim tulisan di layar itu ke Kimpul (isinya tidak memuat kunci).

## 3. Atur kata sandi keempat akun

```
npm run akun -- buat-semua
```

Untuk tiap akun (Pak Martin, Lutfi, Keisha, akun tes), pilih salah satu:
- ketik kata sandinya, Enter, lalu ketik sekali lagi (layar tidak menampilkan apa pun saat mengetik, itu normal); atau
- langsung tekan **Enter** tanpa mengetik: program membuatkan kata sandi acak dan menampilkannya **sekali**. Catat,
  lalu tekan Enter lagi.

Tanda berhasil: `Selesai: 4 akun diatur.` Cek dengan `npm run akun -- daftar`: keempatnya bertuliskan
**kata sandi sudah diatur**. Berikan kata sandi ke orangnya lewat jalur pribadi, bukan lewat bot Kimpul.

## 4. Import ke Vercel dan tempel `.env.vercel`

1. Buka https://vercel.com/new, pilih repo **kantor-visual**, klik **Import**.
2. Framework terdeteksi **Vite**; Build Command dan Output Directory biarkan apa adanya (sudah diatur `vercel.json`).
3. Buka bagian **Environment Variables**. Buka berkas `.env.vercel` (folder kantor-visual) dengan Notepad, salin semua
   isinya, lalu tempel ke kotak **Key** yang pertama. Vercel otomatis memecahnya menjadi baris-baris `KV_SUPABASE_…`.

## 5. Deploy

1. Klik **Deploy**, tunggu sampai muncul **Congratulations**.
2. Setelah berhasil, **hapus berkas `.env.vercel`** (isinya sudah tersimpan di Vercel). Berkas `.env` dibiarkan.

## Setelah itu: nyalakan pengirim papan di PC kantor

```
npm run kirim-supabase
```

Tanda berhasil: dalam beberapa detik muncul `papan terkirim (… tugas)`. Biarkan jendela ini terbuka (nanti Kimpul
memasangnya ke Satpam supaya menyala sendiri saat PC hidup).

## Tanda semuanya berhasil

1. Buka alamat dari Vercel (contoh `https://kantor-visual.vercel.app`): muncul halaman **Masuk**.
2. Masuk dengan `lutfi@boomboo.id`: muncul kotak hijau **Kantor menyala** dan daftar tugas.
3. Biarkan terbuka, lalu buat perubahan kecil di papan (misalnya kirim tugas lewat Kimpul): kartu baru muncul sendiri
   tanpa memuat ulang (atau paling lambat 3 detik kalau tanpa JWT secret).
4. Buka juga dari HP: tampil kartu tugas dan status per project; tombol **Tampilkan adegan kantor** membuka gambar
   kantornya.
5. Tutup jendela `npm run kirim-supabase`, tunggu 3-4 menit: website menampilkan kotak merah **Kantor sedang mati
   sejak …**. Nyalakan lagi, kotak kembali hijau.

Kalau masuk ditolak 5 kali berturut-turut, akun/alamat itu dikunci 15 menit (pengaman tebak-tebakan kata sandi).
