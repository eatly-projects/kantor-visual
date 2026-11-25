# Kantor Visual (Kantor Digital, tahap 1)

Kantor pixel art 2D tempat setiap sesi Claude Code tampil sebagai **karakter**. Karakter masuk lewat pintu, jalan ke meja, lalu mengetik, membaca, berpikir, atau menunggu izin, sesuai yang sedang dikerjakan sesi Claude itu.

Ini baru **tahap 1: fondasi + bukti jalan**. Gambar karakter dan ruangan masih **sementara** (dibuat dengan kode). Bentuk karakter, ruangan per project, dan gerakan per kejadian akan dirancang bersama Lutfi di tahap berikutnya.

Dibuat dengan: Phaser 4 (mesin game), Vite (server tampilan), Node.js + `ws` (server kantor), `easystarjs` (mencari jalan menghindari meja). Semua gratis.

---

## Cara menjalankan

Butuh 3 jendela terminal (PowerShell). Semua dijalankan di folder `C:\projects\kantor-digital\kantor-visual`.

1. **Sekali saja:** ketik `npm install` lalu Enter.
2. **Terminal 1, server kantor:** ketik `npm run server` lalu Enter.
   - Tanda berhasil: muncul tulisan `Server kantor jalan di http://localhost:4195`.
3. **Terminal 2, tampilan:** ketik `npm run dev` lalu Enter.
   - Tanda berhasil: muncul alamat `http://localhost:5195/`.
4. Buka **http://localhost:5195** di browser.
   - Tanda berhasil: ruangan kantor tampil, dan di kanan atas tertulis "Tersambung ke server kantor".
5. **Terminal 3, simulasi:** ketik `npm run simulasi` lalu Enter.
   - Tanda berhasil: dua karakter (Operasional Boomboo dan Eaats Dashboard) masuk lewat pintu, jalan ke meja, membaca, mengetik, satu menunggu izin (gelembung "!" kuning), lalu istirahat di pojok santai. Ini berulang terus.
6. Untuk berhenti: tekan `Ctrl + C` di tiap terminal. Saat simulasi dihentikan, kedua karakter pulang lewat pintu.

> Sesi Claude Code yang sungguhan juga ikut muncul, karena server membaca catatan sesi (lihat "Dari mana server tahu" di bawah).

---

## Arti gerakan

| Status sesi Claude | Karakter |
|---|---|
| Sesi baru dibuka | Masuk lewat pintu, jalan ke meja, duduk (gelembung **Z**) |
| Berpikir | Duduk di meja, gelembung **…** |
| Membaca berkas / mencari / membaca internet | Duduk memegang kertas, gelembung **buku** |
| Mengubah berkas / menjalankan perintah | **Mengetik** di komputer |
| Menunggu izin Lutfi | Gelembung **!** kuning yang melompat-lompat |
| Tugas selesai | Berdiri, jalan ke pojok santai, gelembung **centang** |
| Sesi ditutup | Jalan ke pintu lalu hilang |

Aturan ini masih contoh. Peran mana yang bergerak untuk kejadian apa akan diputuskan Lutfi.

Panel **"Siapa sedang apa"** di samping kantor menulis hal yang sama dengan kata-kata.

---

## Dari mana server tahu?

Ada dua jalur. Keduanya **hanya mengambil data ringkas** (id sesi, folder project, jenis kejadian, nama alat, jam). Isi chat, prompt, perintah, dan isi berkas **tidak pernah disimpan dan tidak pernah dikirim** ke tampilan.

1. **Catatan sesi (sudah jalan sekarang).** Server membaca berkas `C:\Users\Lutfi\.claude\projects\*\*.jsonl` yang ditulis Claude Code. Untuk mematikannya: `npm run server -- --tanpa-transkrip`, atau ubah `"bacaTranskrip": false` di `config/ruangan.json`.
2. **Hook Claude Code (lebih cepat dan tepat, belum dipasang).** Claude Code mengirim kabar langsung ke `http://localhost:4195/kejadian`. Ini perlu mengubah `C:\Users\Lutfi\.claude\settings.json`, jadi **Claude akan minta izin Lutfi dulu**. Isinya ada di bagian "Hook untuk dipasang nanti".

**Project "bekal dulu" selalu dibuang.** Setiap kejadian yang folder kerjanya mengandung kata itu dibuang server, tidak pernah tampil, dan tidak ada di config.

Kalau server kantor mati, Claude Code tetap jalan normal (kiriman yang gagal diabaikan).

---

## Daftar ruangan

Ada di `config/ruangan.json`. Setiap ruangan punya nama dan folder project-nya. Folder yang tidak terdaftar masuk ruangan **"Project lain"**. Setelah mengubah berkas ini, matikan server (`Ctrl + C`) lalu jalankan lagi `npm run server`.

Untuk sekarang semua sesi tampil di **satu ruang contoh**, dengan nama ruangan project tertulis di bawah karakternya. Satu ruangan per project menyusul di tahap berikutnya.

---

## Hook untuk dipasang nanti

**Jangan dipasang sendiri dulu.** Claude akan menunjukkan ini dan meminta izin sebelum menambahkannya ke `C:\Users\Lutfi\.claude\settings.json` (digabung dengan hook yang sudah ada, tidak menimpa).

```json
{
  "hooks": {
    "SessionStart": [
      { "hooks": [ { "type": "command", "command": "curl -s -m 2 -X POST -H \"Content-Type: application/json\" --data-binary @- http://localhost:4195/kejadian || exit 0", "timeout": 5 } ] }
    ],
    "UserPromptSubmit": [
      { "hooks": [ { "type": "http", "url": "http://localhost:4195/kejadian", "timeout": 3 } ] }
    ],
    "PreToolUse": [
      { "matcher": "*", "hooks": [ { "type": "http", "url": "http://localhost:4195/kejadian", "timeout": 3 } ] }
    ],
    "PostToolUse": [
      { "matcher": "*", "hooks": [ { "type": "http", "url": "http://localhost:4195/kejadian", "timeout": 3 } ] }
    ],
    "PermissionRequest": [
      { "matcher": "*", "hooks": [ { "type": "http", "url": "http://localhost:4195/kejadian", "timeout": 3 } ] }
    ],
    "Notification": [
      { "hooks": [ { "type": "http", "url": "http://localhost:4195/kejadian", "timeout": 3 } ] }
    ],
    "Stop": [
      { "hooks": [ { "type": "http", "url": "http://localhost:4195/kejadian", "timeout": 3 } ] }
    ],
    "SubagentStart": [
      { "hooks": [ { "type": "http", "url": "http://localhost:4195/kejadian", "timeout": 3 } ] }
    ],
    "SubagentStop": [
      { "hooks": [ { "type": "http", "url": "http://localhost:4195/kejadian", "timeout": 3 } ] }
    ],
    "SessionEnd": [
      { "hooks": [ { "type": "http", "url": "http://localhost:4195/kejadian", "timeout": 3 } ] }
    ]
  }
}
```

Catatan:
- `SessionStart` memakai `curl` (tipe `command`) karena menurut dokumentasi Claude Code, hook tipe `http` tidak didukung untuk SessionStart. Server menjawab kosong, jadi tidak ada teks yang masuk ke percakapan Claude.
- `timeout` 3 detik: kalau server kantor mati, Claude Code tidak menunggu lama.
- Hook ini berlaku untuk **semua** sesi Claude Code, termasuk bekal dulu. Itu aman karena server membuangnya.

---

## Perintah lain

| Perintah | Gunanya |
|---|---|
| `npm run aset` | Membuat ulang gambar sementara dan peta ruangan (`public/aset/`) |
| `npm run cek` | Cek otomatis dengan Playwright: merekam gerakan karakter 30 detik dan menyimpan screenshot ke folder `bukti/` (desktop, HP, tablet). Jalankan saat server, tampilan, dan simulasi sedang jalan. |
| `npm run build` | Membuat versi siap pakai di folder `dist/` |
| `npm run simulasi -- --sekali` | Simulasi satu putaran saja, lalu kedua karakter pulang |

Server juga punya halaman `http://localhost:4195/status` yang menampilkan daftar sesi dalam bentuk data (untuk pengecekan).

---

## Isi folder

| Folder / berkas | Isi |
|---|---|
| `server/` | Server kantor (port 4195): terima hook, baca catatan sesi, saring bekal dulu, kirim status ke browser |
| `src/` | Tampilan kantor (Phaser 4): ruangan, karakter, panel "Siapa sedang apa" |
| `skrip/buat-aset.js` | Menggambar tileset 16 px, karakter, ikon, dan peta Tiled JSON dengan kode |
| `skrip/simulasi.js` | Pengirim kejadian palsu |
| `skrip/cek-layar.js` | Cek otomatis + screenshot (Playwright) |
| `config/ruangan.json` | Daftar ruangan dan folder project |
| `public/aset/` | Hasil `npm run aset`. `ruang-contoh.json` bisa dibuka di aplikasi Tiled kalau ingin menggeser meja dengan mouse |
| `ASET-USULAN.md` | Daftar aset gratis yang diusulkan untuk diunduh (menunggu izin Lutfi) |

Port yang dipakai: **5195** (tampilan) dan **4195** (server kantor). Bukan 4000, 5173, 5180, atau 5190.

---

## Langkah berikutnya

1. Lutfi memilih aset dari `ASET-USULAN.md`, lalu Claude mengunduh yang disetujui dan mengganti gambar sementara.
2. Merancang karakter bersama Lutfi: peran PM, engineer, tester, desainer, dan Asisten Pribadi, beserta gerakan khas tiap peran.
3. Satu ruangan per project, plus ruangan Asisten di atas semua ruangan.
4. Memasang hook `http` (dengan izin Lutfi) supaya gerakan lebih cepat dan tepat, termasuk tanda "menunggu izin".
5. Papan tulis di dinding menampilkan antrean tugas Mandor.
6. Suara (opsional): bunyi ketikan dan tanda "!" saat menunggu izin.

## Catatan teknis

- Paket `phaser4-rex-plugins`, `sharp`, dan `free-tex-packer-core` sudah dipasang tetapi belum dipakai di tahap 1. Gelembung masih berupa ikon sederhana, dan karakter masih satu lembar sprite biasa tanpa atlas.
- `npm audit` memberi 3 peringatan (1 rendah, 2 sedang) dari paket `i18next` yang ikut terbawa `phaser4-rex-plugins`. Kita tidak memakai fitur terjemahannya, dan server hanya bisa diakses dari laptop ini, jadi risikonya kecil.
