# Akun website Kantor Visual

Website papan tugas online hanya bisa dibuka oleh akun di daftar ini. Akun disimpan di tabel `kantor_visual.akun`
di Supabase kantor (bukan di menu Authentication Supabase). Kata sandi **tidak pernah** ditulis di berkas, chat, atau
dokumen mana pun: Lutfi mengetiknya sendiri lewat `npm run akun`, dan yang disimpan hanya hash-nya (sandi acak yang
tidak bisa dibalik).

## Daftar akun

| Email | Nama | Peran | Catatan |
|---|---|---|---|
| martin@boomboo.id | Pak Martin | bos | |
| lutfi@boomboo.id | Lutfi | pemilik | pemilik sistem |
| keisha@cantik.banget | Keisha | penonton | |
| sementara@boomboo.id | Akun tes | tes | **akun tes, nanti dihapus** |

Keempat akun sudah dibuat oleh berkas SQL, tetapi **belum bisa masuk** sampai kata sandinya diatur (langkah 6 di
`docs/PASANG.md`).

## Cara mengatur akun

Semua perintah diketik di jendela **PowerShell** (bukan Git Bash), di folder `C:\projects\kantor-digital\kantor-visual`.
Berkas `.env` harus sudah berisi `KV_SUPABASE_URL` dan `KV_SUPABASE_SERVICE_KEY`.

| Mau apa | Ketik | Tanda berhasil |
|---|---|---|
| Lihat semua akun | `npm run akun -- daftar` | Muncul daftar akun dan keterangan "kata sandi sudah diatur / BELUM diatur" |
| Tambah orang baru | `npm run akun -- tambah email@contoh.com "Nama Orang" penonton` lalu ketik kata sandinya dua kali | "Kata sandi … sudah diatur. Orangnya sekarang bisa masuk ke website." |
| Ganti kata sandi | `npm run akun -- ganti-sandi email@contoh.com` lalu ketik kata sandi baru dua kali | "Kata sandi … sudah diganti." Sesi lama orang itu otomatis keluar. |
| Hapus akses | `npm run akun -- hapus email@contoh.com` lalu ketik `HAPUS` | "Akun … sudah dihapus." Papan di HP/laptopnya berhenti dalam beberapa detik. |

Catatan:
- Saat mengetik kata sandi, layar **tidak menampilkan apa pun**. Itu normal. Tekan Enter setelah selesai.
- Kata sandi minimal 10 huruf. Saran: gabungkan 3-4 kata acak dengan tanda hubung.
- Berikan kata sandi ke orangnya lewat jalur pribadi (bicara langsung atau chat pribadi Lutfi), **bukan lewat bot
  Kimpul**.
- "Tambah" dengan email yang sudah ada hanya memperbarui nama/peran lalu meminta kata sandi baru.

## Menghentikan sementara tanpa menghapus (lewat SQL Editor Supabase)

```sql
-- nonaktifkan (tidak bisa masuk, sesi yang terbuka berhenti dalam beberapa detik)
update kantor_visual.akun set aktif = false, diubah = now() where email = 'email@contoh.com';
-- aktifkan lagi
update kantor_visual.akun set aktif = true, diubah = now() where email = 'email@contoh.com';
```

## Menghapus akun tes

Kalau sudah tidak dipakai: `npm run akun -- hapus sementara@boomboo.id`, lalu hapus barisnya dari tabel di atas.
