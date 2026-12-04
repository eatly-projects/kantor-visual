# Kantor Visual (Kantor Digital, tahap 3)

Kantor pixel art 2D yang mewah. Setiap sesi Claude Code tampil sebagai **tim di ruangan project-nya**: Manajer Proyek, 3 Engineer, Tester, dan 2 Desainer. Mereka berjalan, duduk, mengetik, membaca, menyusun rencana di papan tulis, dan rehat kopi sesuai pekerjaan Claude yang sungguhan. Asisten Pribadi punya ruangan sendiri di Lantai Atas.

Dibuat dengan: Phaser 4 (mesin game), Vite (server tampilan), Node.js + `ws` (server kantor), `easystarjs` (mencari jalan menghindari meja). Semua gratis. Asal gambar ada di `KREDIT.md`.

---

## Cara menjalankan

Butuh 3 jendela terminal (PowerShell). Semua dijalankan di folder `C:\projects\kantor-digital\kantor-visual`.

1. **Sekali saja:** ketik `npm install` lalu Enter.
2. **Terminal 1, server kantor:** ketik `npm run server` lalu Enter.
   - Tanda berhasil: muncul tulisan `Server kantor jalan di http://localhost:4195`.
3. **Terminal 2, tampilan:** ketik `npm run dev` lalu Enter.
   - Tanda berhasil: muncul tulisan `Aset kantor dibuat: 13 ruangan project`, lalu alamat `http://localhost:5195/`.
4. Buka **http://localhost:5195** di browser.
   - Tanda berhasil: lantai kantor tampil, dan di kanan atas tertulis "Tersambung ke server kantor".
5. **Terminal 3, simulasi (untuk mencoba):** ketik `npm run simulasi` lalu Enter.
   - Tanda berhasil: tim masuk ke ruangan Operasional Boomboo dan Eaats Dashboard, lalu Asisten Pribadi mulai bekerja.
   - Manajer Proyek ke papan tulis, Engineer mengetik, Desainer mengubah tampilan, dan Tester minta izin (gelembung "!" kuning) lalu menguji.
   - Asisten turun lewat lift membawa kertas tugas ke pintu ruangan Eaats Dashboard, lalu ke 1O1 Cabin Sales Pickup. Manajer Proyek keluar menerimanya, lalu Asisten kembali ke Lantai Atas.
   - Simulasi ini berulang terus.
6. Untuk berhenti: tekan `Ctrl + C` di tiap terminal. Saat simulasi dihentikan, tim pulang lewat pintu.

Cara memakai tampilan:
- **Seret** untuk menggeser lantai.
- **Roda mouse** atau **cubit dua jari** untuk memperbesar. Bisa juga dengan tombol "+ Perbesar" dan "− Perkecil" di pojok kiri atas kantor.
- **Layar penuh:** klik tombol emas "Layar penuh" di pojok kiri atas kantor. Untuk keluar, tekan **Esc** atau klik "Keluar layar penuh".
- **Klik sebuah ruangan**, atau klik namanya di papan "Siapa sedang apa", untuk melihatnya dari dekat.
- **Klik seseorang** untuk menyapanya. Ia menjawab sesuai kegiatannya saat itu dan sudah berapa lama, misalnya "Lagi jalanin tes, bentar ya".
  - Mouse yang menyentuh orang membuatnya bersinar, dengan cincin emas di kakinya.
  - Bar kopi, papan tulis, akuarium, dan air mancur juga bisa diklik.
- Papan **"Siapa sedang apa"** ada di dalam kantor: di kanan atas pada layar lebar, atau di bawah pada HP dan tablet berdiri.
  - Klik judulnya untuk melipat atau membuka papan.
- Tombol "Lihat seluruh lantai" mengembalikan tampilan, dan tombol "Ruang Asisten" langsung ke Lantai Atas.

> Sesi Claude Code yang sungguhan juga ikut muncul, karena server membaca catatan sesi (lihat "Dari mana server tahu").

---

## Desain kantor

Arahan dari Lutfi: "yang penting terlihat seperti kantor yang cukup mewah dan keren". Pilihan desainnya:

| Bagian | Isi |
|---|---|
| **Lantai Atas: Ruang Asisten Pribadi** | Marmer hitam berurat emas, karpet merah berbingkai emas, meja eksekutif walnut dengan kursi kulit, sofa kulit cokelat, akuarium, meja rapat, dan jendela panorama kota. Asisten berjas dan berdasi emas, selalu ada di sini. |
| **Lobi** | Lantai marmer krem, jendela pemandangan kota di sepanjang dinding, lift ke Lantai Atas, meja resepsionis, karpet biru-emas dengan bangku tunggu, dan dua air mancur marmer. |
| **Bar Kopi** (kiri lobi) | Parket gelap, meja bar marmer hitam bertepi emas, mesin kopi, kursi bar, dan lampu gantung. |
| **Lounge** (kanan lobi) | Karpet hijau zamrud bertepi emas dan dua set sofa beludru hijau. |
| **Ruangan project** | Satu ruangan berdinding kaca untuk tiap project di `config/ruangan.json`, ditambah "Project lain". Lantainya kayu hangat. Ada 7 meja: Manajer Proyek (meja walnut + lampu), 3 Engineer dan Tester (laptop), serta 2 Desainer (tablet gambar). Juga ada papan tulis, tanaman, pintu kaca, dan papan nama di atas ruangan. |

**Ruangan aktif dan kosong:**
- Ruangan yang sedang ada sesinya terang, lampunya menyala, dan papan namanya berwarna emas.
- Ruangan yang kosong diredupkan.

**Suasana mengikuti jam laptop:**
- **pagi** (06.00–10.00): sedikit hangat;
- **siang** (10.00–15.00): normal;
- **sore** (15.00–18.00): jingga;
- **malam** (18.00–06.00): biru gelap, jendela kota menyala, dan lampu ruangan berpendar.

Pendar cahaya (efek bloom Phaser 4) hanya dipakai sore dan malam.

**Untuk mencoba suasana lain:** buka `http://localhost:5195/?jam=20` untuk malam, atau `?jam=16` untuk sore. Kalau laptop terasa berat, tambahkan `?efek=0` untuk mematikan efek pendar.

**Tampilan di berbagai layar:**
- Semua tombol dan papan "Siapa sedang apa" ada **di dalam kantor** (kanvas), jadi tetap terlihat saat layar penuh.
- Di layar lebar, papan ada di kanan atas. Di HP dan tablet berdiri, papan pindah ke bawah dan bisa dilipat.
- Lantai otomatis digeser supaya tidak tertutup papan, dan tidak ada gulir ke samping.

---

## Aturan peran (siapa bergerak untuk kejadian apa)

Aturan ini sederhana dan ada di satu tempat, `server/kejadian.js` (bagian paling atas), supaya mudah diubah.

| Yang dikerjakan Claude | Yang bergerak di kantor |
|---|---|
| Menerima tugas baru | **Manajer Proyek** duduk berpikir (gelembung **…**) |
| Menyusun rencana: daftar tugas (TodoWrite) atau mode rencana | **Manajer Proyek** berjalan ke **papan tulis** (gelembung papan) |
| Mengubah kode | **Engineer** mengetik di laptop |
| Membaca atau mencari berkas, membaca internet | **Engineer** membaca kertas (gelembung buku) |
| Menjalankan tes, build, atau lint, atau memakai alat browser | **Tester** menguji (gelembung kaca pembesar) |
| Mengubah berkas CSS, tampilan, atau gambar (`.css`, `.svg`, `.png`, folder `styles`/`assets`, `tailwind.config`) | **Desainer** mengetik di tablet gambar (gelembung pena) |
| Menunggu izin Lutfi, atau ada pertanyaan untuk Lutfi | Gelembung **!** kuning melompat di atas orang yang sedang bekerja |
| Subagent mulai bekerja | **Engineer tambahan** duduk dan ikut bekerja. Jenis subagent "Plan" memakai Manajer Proyek, dan jenis "review"/"test" memakai Tester. |
| Tugas selesai | **Manajer Proyek** memberi **centang** |
| Sesi dibuka / ditutup | Tim masuk / pulang lewat pintu kaca ruangan |
| Sesi Asisten (`C:\projects\kantor-digital\asisten`) | **Asisten Pribadi** di Lantai Atas yang bergerak |

**Rehat kopi:** anggota yang sedang santai sesekali berjalan ke bar kopi atau lounge (gelembung cangkir), lalu kembali ke mejanya. Paling banyak 3 orang sekaligus, supaya tidak ramai. Kalau ada tugas, ia langsung kembali.

Papan **"Siapa sedang apa"** di dalam kantor menulis hal yang sama dengan kata-kata, dikelompokkan per ruangan.

**Sapaan saat orang diklik:**
- Kalimatnya santai dan berganti-ganti, tidak mengulang kalimat yang baru dipakai.
- Isinya berdasarkan keadaan nyata saat itu: peran, jenis kegiatan, nama project, dan sudah berapa lama ("udah 5 menit"). Isi pesan Claude tidak pernah dipakai.
- Kalimatnya bisa diubah di `src/lib/obrolan.js`.
- Asisten Pribadi punya sapaan sendiri dan menyebut kabar terakhirnya.
- Kalau berkas antrean program asisten ada (`C:\projects\kantor-digital\asisten\data\antrian.json`), Asisten juga menyebut jumlahnya, misalnya "1 tugas berjalan, 2 antri".
  - Hanya angka yang dibaca, tidak pernah isinya, dan berkasnya tidak pernah diubah.

---

## Kabar dari program asisten (Asisten mengantar tugas)

Program asisten (`C:\projects\kantor-digital\asisten`) bisa mengirim kabar ke `POST http://localhost:4195/kejadian`:

```json
{ "sumber": "asisten", "jenis": "kirim_tugas", "proyek_folder": "C:\\projects\\EATS-DASHBOARD", "ringkas": "Tambah laporan jurnal harian" }
```

| `jenis` | Yang terlihat di kantor |
|---|---|
| `kirim_tugas` | Asisten membawa kertas tugas, naik lift turun dari Lantai Atas, lalu berjalan ke pintu ruangan project. Ia menyampaikan ringkasannya, Manajer Proyek keluar menerima kertasnya ("Siap, tugasnya saya terima!"), lalu Asisten kembali ke Lantai Atas. Kalau ruangannya sedang kosong, Manajer Proyek muncul sebentar dari dalam pintu. Beberapa tugas sekaligus diantar bergiliran. |
| `tugas_selesai` | Manajer Proyek ruangan itu memberi centang dan gelembung "Tugas selesai: …". Kalau ruangannya kosong, gelembung muncul di pintunya. |
| `tanya_lutfi` | Asisten memakai ikon telepon dengan tanda tanya selama 1 menit. `proyek_folder` boleh kosong. |

Aturan server:
- Kabar diperiksa dulu. Jenis yang tidak dikenal, atau `proyek_folder` yang kosong untuk `kirim_tugas`/`tugas_selesai`, dilewati.
- Field lain diabaikan.
- `ringkas` dipotong paling banyak 140 huruf.
- Saringan bekal dulu juga berlaku untuk `proyek_folder` dan `ringkas`.
- Server tidak pernah mati karena kabar yang rusak.
- Klik Asisten untuk melihat kabar terakhirnya. Kabar itu juga tampil di papan "Siapa sedang apa" selama 30 menit.

---

## Dari mana server tahu?

Ada dua jalur. Keduanya **hanya mengambil data ringkas**: id sesi, folder project, jenis kejadian, nama alat, jam, dan kategori peran. Isi chat, prompt, perintah, dan isi berkas **tidak pernah disimpan dan tidak pernah dikirim** ke tampilan. Nama berkas atau perintah hanya dilihat sekilas untuk menentukan kategori (misalnya "berkas desain" atau "perintah tes"), lalu langsung dibuang.

1. **Catatan sesi (sudah jalan sekarang).** Server membaca berkas `C:\Users\Lutfi\.claude\projects\*\*.jsonl` yang ditulis Claude Code. Untuk mematikannya, jalankan `npm run server -- --tanpa-transkrip`, atau ubah `"bacaTranskrip": false` di `config/ruangan.json`.
   - Subagent tidak terlihat lewat jalur ini, hanya lewat hook.
2. **Hook Claude Code (lebih cepat dan tepat, belum dipasang).** Claude Code mengirim kabar langsung ke `http://localhost:4195/kejadian`.
   - Ini perlu mengubah `C:\Users\Lutfi\.claude\settings.json`, jadi **Claude akan minta izin Lutfi dulu**.
   - Isinya ada di bagian "Hook untuk dipasang nanti".

**Project "bekal dulu" selalu dibuang.** Setiap kejadian yang folder kerjanya mengandung kata itu dibuang server. Project itu tidak pernah tampil dan tidak ada di config.

Kalau server kantor mati, Claude Code tetap jalan normal, karena kiriman yang gagal diabaikan.

---

## Daftar ruangan

Daftarnya ada di `config/ruangan.json`. Setiap ruangan punya nama dan folder project-nya.
- Folder yang tidak terdaftar masuk ruangan **"Project lain"**.
- Folder bernama dengan spasi boleh, misalnya `C:\projects\1O1 Cabin Sales Pickup` (dashboard booking 1O1 Cabin Cikole milik Pak Martin).
  - Nama folder catatan Claude seperti `C--projects-1O1-Cabin-Sales-Pickup` juga dikenali sebagai ruangan yang sama.
- Ruangan dengan `"jenis": "eksekutif"` (Asisten Pribadi) tidak dibuat sebagai ruangan biasa, karena tempatnya di Lantai Atas.
- Untuk menyembunyikan sebuah ruangan dari lantai, tambahkan `"tampil": false`.

Setelah mengubah berkas ini, matikan kedua server (`Ctrl + C`), lalu jalankan lagi `npm run server` dan `npm run dev`. `npm run dev` otomatis menggambar ulang denah lantai.

---

## Hook untuk dipasang nanti

**Jangan dipasang sendiri dulu.** Claude akan menunjukkan ini dan meminta izin sebelum menambahkannya ke `C:\Users\Lutfi\.claude\settings.json`. Hook ini digabung dengan hook yang sudah ada, tidak menimpa.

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
- `SessionStart` memakai `curl` (tipe `command`), karena menurut dokumentasi Claude Code hook tipe `http` tidak didukung untuk SessionStart. Server menjawab kosong, jadi tidak ada teks yang masuk ke percakapan Claude.
- `timeout` 3 detik: kalau server kantor mati, Claude Code tidak menunggu lama.
- Hook ini berlaku untuk **semua** sesi Claude Code, termasuk bekal dulu. Itu aman karena server membuangnya.

---

## Perintah lain

| Perintah | Gunanya |
|---|---|
| `npm run aset` | Menggambar ulang semua aset: tileset, karakter, atlas perabot, ikon, dan denah lantai (`public/aset/`). Otomatis dijalankan oleh `npm run dev` dan `npm run build`. |
| `npm run cek` | Cek otomatis dengan Playwright: merekam gerakan 50 detik, lalu menyimpan screenshot desktop (1440), tablet (820), HP (390), dan suasana malam ke folder `bukti/`. Jalankan saat server, tampilan, dan simulasi sedang jalan. |
| `npm run build` | Membuat versi siap pakai di folder `dist/` |
| `npm run simulasi -- --sekali` | Simulasi satu putaran saja, lalu semua tim pulang |

Server juga punya halaman `http://localhost:4195/status` yang menampilkan daftar sesi dalam bentuk data (untuk pengecekan).

---

## Isi folder

| Folder / berkas | Isi |
|---|---|
| `server/` | Server kantor (port 4195): menerima hook, membaca catatan sesi, menyaring bekal dulu, menentukan peran, dan mengirim status ke browser |
| `src/` | Tampilan kantor (Phaser 4): `scenes/KantorScene.js` (lantai, tim, kamera, suasana, Asisten mengantar tugas), `scenes/HudScene.js` (tombol, layar penuh, papan "Siapa sedang apa"), `lib/obrolan.js` (kalimat sapaan) |
| `skrip/aset/` | Pembuat aset: `tileset.js` (lantai dan dinding mewah), `karakter.js` (merakit karakter dari lemari baju), `perabot.js` (atlas perabot), `peta.js` (denah lantai Tiled JSON) |
| `skrip/simulasi.js`, `skrip/cek-layar.js` | Kejadian palsu dan cek otomatis |
| `config/ruangan.json` | Daftar ruangan dan folder project |
| `aset-unduhan/pixel-agents/` | Gambar asli dari Pixel Agents (MIT), apa adanya |
| `public/aset/` | Hasil `npm run aset`. `lantai-kantor.json` bisa dibuka di aplikasi Tiled. |
| `KREDIT.md` | Asal dan lisensi setiap aset |
| `ASET-USULAN.md` | Daftar aset gratis: mana yang sudah diunduh, dan mana yang perlu Lutfi unduh sendiri |

Port yang dipakai: **5195** (tampilan) dan **4195** (server kantor). Bukan 4000, 5173, 5180, atau 5190.

---

## Catatan dan yang belum

- **Bukti yang sudah ada:** dicek dengan Playwright (Chromium tanpa layar) di desktop, tablet, dan HP, termasuk suasana malam, sorot dan klik orang, layar penuh, dan Asisten mengantar tugas.
- Tombol Esc tidak bisa dicoba di browser tanpa layar. Di sana keluar layar penuh dicoba lewat perintah browser. Di Edge, Esc adalah cara bawaan browser untuk keluar layar penuh.
- Layar penuh tidak tersedia di iPhone (Safari), jadi tombolnya disembunyikan di sana.
- Di Chromium tanpa layar (tanpa kartu grafis), tampilan hanya berjalan sekitar 8 gambar per detik. Di Edge biasa dengan kartu grafis seharusnya jauh lebih mulus. Kalau terasa berat, pakai `?efek=0`.
- Beberapa aset di `ASET-USULAN.md` belum diunduh karena situsnya menolak unduhan otomatis. Aset itu **tidak dibutuhkan** untuk tampilan sekarang.
- Paket `phaser4-rex-plugins` dan `sharp` sudah terpasang, tetapi belum dipakai.
- `npm audit` memberi 3 peringatan dari paket `i18next` yang ikut terbawa `phaser4-rex-plugins`. Fitur terjemahannya tidak dipakai, dan server hanya bisa diakses dari laptop ini.

## Langkah berikutnya

1. Lutfi mencoba di Edge, lalu memberi masukan soal tampilan dan aturan peran.
2. Memasang hook `http` (dengan izin Lutfi), supaya gerakan lebih cepat dan subagent ikut terlihat.
3. Papan tulis di tiap ruangan menampilkan antrean tugas Mandor.
4. Percakapan antar-project (A ↔ B) sebagai karakter yang berjalan ke ruangan lain.
5. Suara (opsional): bunyi ketikan, dan tanda bunyi saat menunggu izin.

## Karakter Notulen di tiap ruangan (T174, 3 Des 2026)

Permintaan Lutfi 1 Des: "notulen per project". Program Asisten (`lib/notulen.js`) punya petugas notulen terpisah yang menyapu
commit SEMUA cabang di semua project tiap 30 menit (siapa mengubah apa, kapan, kenapa) lalu menulis `papan.proyek[].notulen`.

- Tiap ruangan project (dan Ruang Asisten di Lantai Atas) punya **1 karakter Notulen**: rompi hijau tua, tali tanda pengenal,
  papan klip, berdiri di sudut kanan bawah ruangan dekat tanaman. Tidak ikut rehat kopi, selalu ada walau ruangan gelap.
- Kalau project di ruangan itu berubah **hari ini**, Notulen membawa ikon kertas di atas kepalanya.
- **Klik Notulen**: gelembung "Notulen · <ruangan>" berisi perubahan terakhir (kapan, oleh siapa, judulnya), jumlah perubahan hari ini
  dan 7 hari terakhir, ringkasan harian kalau ditulis AI, dan jumlah berkas yang sedang diubah tapi belum disimpan.
  Ruangan berisi beberapa project (Kantor Digital = Kantor Visual + Jembatan WA) menampilkan dua yang terbaru.
- Website "Lihat daftar" → "Status per project": kotak "Catatan notulen" di bawah tiap project.
- Privasi: kode tugas (T…) dibuang, teks lewat penyaring kredensial / nomor / email, project terlarang dibuang; program bot
  (Asisten, Jembatan WA) hanya tampil "Program bot diperbarui" (judul commit tidak dikirim dari Asisten).
- Kode: `server/papan.js` (`ringkasNotulen`), `server/papan-web.js`, `src/lib/papan-tugas.js` (`notulenRuangan`),
  `src/lib/obrolan.js` (`kalimatNotulen`), `src/scenes/KantorScene.js` (`buatNotulen`), `src/web/tampilan.js` (`htmlNotulen`),
  aset: `skrip/aset/karakter.js` (resep `notulen`) + `skrip/aset/peta.js` (titik `notulen`).
- Cek tampilan dengan papan contoh: `KV_PAPAN_UJI=<papan.json berisi notulen> node skrip/cek-web.js notulen` (memotret gelembung
  Notulen di tiap ukuran layar).

## Papan tugas online (Vercel + Supabase kantor), 30 Nov 2026

Website untuk Pak Martin, Lutfi, dan Keisha: papan tugas realtime dari HP/laptop mana pun. Cara memasang:
`docs/PASANG.md`. Daftar akun dan cara menambah/menghapus: `docs/AKUN.md`.

- `server/kirim-supabase.js` (`npm run kirim-supabase`): memantau `asisten/data/papan.json`, menyaring isinya
  (`server/papan-web.js` + `server/privasi.js`: tanpa isi chat, tanpa folder/kode/model, kredensial dan nomor HP
  disamarkan), lalu mengirim ke tabel `kantor_visual.papan` (setelah tenang 2 detik + detak tiap 1 menit).
- Akses database lewat fungsi `public.kv_*` (`supabase/kantor_visual_rpc.sql`, hanya `service_role`) yang dipanggil
  `server/supabase-rest.js` di `/rest/v1/rpc/kv_*`, karena schema `kantor_visual` tidak bisa dibuka di "Exposed
  schemas". Realtime browser tetap langsung ke `kantor_visual.papan` (tidak butuh Exposed schemas).
  `-- --lihat` mencetak isi yang akan dikirim tanpa mengirim.
- `api/` (fungsi Vercel): `masuk`, `sesi`, `keluar`, `papan`. Akun di `kantor_visual.akun` (hash scrypt, bukan
  Supabase Auth), cookie sesi httpOnly, batas 5 percobaan salah per 15 menit. Kalau `KV_SUPABASE_JWT_SECRET` diisi,
  browser mendapat token 1 jam ber-role `kantor_visual_penonton` (hanya boleh membaca papan) untuk Supabase Realtime;
  kalau tidak, papan diambil lewat `/api/papan` tiap 3 detik.
- `web.html` + `src/web/` (`npm run build:web`): halaman masuk, lalu tampilan UTAMA = adegan kantor Phaser lengkap
  dengan papan HUD-nya, sama seperti tampilan lokal, di semua layar. Layar mendatar (termasuk HP diputar): papan di
  kanan. HP dan tablet tegak: papan di bawah, terbuka sejak awal (bisa dilipat dengan ketuk/tarik ke bawah). Adegan
  memenuhi seluruh layar (`100dvh`, `viewport-fit=cover` + jarak aman poni). Di HP bilah atas ringkas dan gelap:
  judul + "Kantor menyala/mati" + tombol "Menu" (isi: Layar penuh, Lihat daftar, Keluar). Pita merah "Kantor sedang
  mati sejak …" kalau detak berhenti. Tombol "Lihat daftar" membuka lembar kartu (ringkasan angka, "Daftar kerja",
  status per project).
- "Daftar kerja" (4 Des 2026, `src/web/daftar-kerja.js`): satu daftar berisi pekerjaan (T…), riset (R…), janji belum
  ditepati (J…), dan pengingat aktif (PG…). Tombol saringan menurut status nyata papan (Belum dikerjakan, Sedang
  dikerjakan, Berhasil, Gagal, Janji, Pengingat; Menunggu izin / Setengah jadi / Dibatalkan / Berhenti / Belum pasti
  hanya kalau ada isinya) + kotak cari kode (persis: "t17" bukan T178; kode terkait ikut, misalnya janji yang terkait
  T178) atau sebagian judul; keduanya bisa digabung. Isi janji / pengingat dikirim Asisten (`papan.janji`,
  `papan.pengingat`, asisten/lib/papan.js) SETELAH urusan pribadi Lutfi + kontak pribadinya (Keisha, Orang/Pribadi)
  dibuang; tanpa nomor HP / kata sandi. Pekerjaan yang sudah berakhir hanya yang 24 jam terakhir (sama dengan papan).
- Layar penuh (30 Nov): tombol "Layar penuh" di bilah atas membuat seluruh halaman penuh (Fullscreen API, juga awalan
  webkit). iPhone tidak mendukungnya: tombolnya jadi "Tampil penuh" yang membuka petunjuk "Tambah ke Layar Utama".
  `public/manifest.webmanifest` (`display: fullscreen`, cadangan `standalone`) + ikon `public/ikon/` (dibuat ulang
  dengan `node skrip/buat-ikon.js`): dibuka dari ikon layar utama HP, website tampil penuh tanpa bilah browser.
  Cek otomatis: `npm run build:web && node skrip/cek-web.js hp-penuh` (HP tegak/mendatar, tablet, desktop, iPhone).
- Pratinjau lokal (tanpa Supabase/Vercel/akun): `npm run pratinjau:web` lalu buka http://localhost:5196. Datanya
  langsung dari `asisten/data/papan.json`, disaring sama seperti versi online. Berhenti: Ctrl+C.
- `skrip/akun.js` (`npm run akun`): mengatur akun; kata sandi diketik Lutfi sendiri (tersembunyi) atau dibuatkan
  acak dan tampil sekali (`buat-semua`). Hanya jalan di terminal interaktif.
- `skrip/salin-env.js` (`npm run salin-env -- --vercel`): menyalin kunci Supabase kantor dari boomboo-operations ke
  `.env` (+ `.env.vercel` untuk ditempel ke Vercel); layar hanya menampilkan nama variabel, project dicek dulu.
- Ruangan menyala mengikuti daftar project Mandor (`papan.proyek`): project aktif = lampu menyala + tim standby,
  ada tugas berjalan / sesi Claude = tim bekerja, tidak aktif = gelap. Mandor lama tanpa daftar itu = perilaku lama.
- Uji: `npm run uji` (penyaring, waktu WIB, tampilan, hash, cookie, token, alur masuk dengan Supabase palsu) dan
  `npm run build:web && npm run cek:web` (Playwright 375/768/1440 px, hasil di `bukti/web/`).
