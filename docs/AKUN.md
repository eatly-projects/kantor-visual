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

Keempat akun sudah dibuat oleh berkas SQL, tetapi **belum bisa masuk** sampai kata sandinya diatur
(`npm run akun -- buat-semua`, langkah 3 di `docs/PASANG.md`).

## Cara mengatur akun

Semua perintah diketik di jendela **PowerShell** (bukan Git Bash), di folder `C:\projects\kantor-digital\kantor-visual`.
Berkas `.env` harus sudah berisi `KV_SUPABASE_URL` dan `KV_SUPABASE_SERVICE_KEY` (dibuat `npm run salin-env`).

| Mau apa | Ketik | Tanda berhasil |
|---|---|---|
| Atur sandi keempat akun awal sekaligus | `npm run akun -- buat-semua`, lalu untuk tiap akun ketik sandinya dua kali, atau Enter kosong supaya dibuatkan acak (tampil sekali, catat) | "Selesai: … akun diatur." Akun yang sandinya sudah diatur ditanya dulu (ketik `GANTI`, atau Enter untuk melewati). |
| Lihat semua akun | `npm run akun -- daftar` | Muncul daftar akun dan keterangan "kata sandi sudah diatur / BELUM diatur" |
| Tambah orang baru | `npm run akun -- tambah email@contoh.com "Nama Orang" penonton` lalu ketik kata sandinya dua kali | "Kata sandi … sudah diatur. Orangnya sekarang bisa masuk ke website." |
| Ganti kata sandi | `npm run akun -- ganti-sandi email@contoh.com` lalu ketik kata sandi baru dua kali | "Kata sandi … sudah diganti." Sesi lama orang itu otomatis keluar. |
| Hentikan sementara | `npm run akun -- nonaktif email@contoh.com` | "Akun … dinonaktifkan." Sesi yang terbuka berhenti dalam beberapa detik. |
| Aktifkan lagi | `npm run akun -- aktifkan email@contoh.com` | "Akun … aktif lagi." |
| Hapus akses | `npm run akun -- hapus email@contoh.com` lalu ketik `HAPUS` | "Akun … sudah dihapus." Papan di HP/laptopnya berhenti dalam beberapa detik. |

Catatan:
- Saat mengetik kata sandi, layar **tidak menampilkan apa pun**. Itu normal. Tekan Enter setelah selesai.
- Kata sandi minimal 10 huruf. Saran: gabungkan 3-4 kata acak dengan tanda hubung.
- Berikan kata sandi ke orangnya lewat jalur pribadi (bicara langsung atau chat pribadi Lutfi), **bukan lewat bot
  Kimpul**.
- "Tambah" dengan email yang sudah ada hanya memperbarui nama/peran lalu meminta kata sandi baru.

## Menghapus akun tes

Kalau sudah tidak dipakai: `npm run akun -- hapus sementara@boomboo.id`, lalu hapus barisnya dari tabel di atas.
