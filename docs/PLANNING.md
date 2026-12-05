# Rencana T205: Kantor Visual lebih hidup dan bisa dijahili (6 Des 2026)

Permintaan Lutfi: animasi lebih bagus (modern, tidak lebay), responsif HP/tablet/desktop, dan jauh lebih banyak
interaksi dengan karakter, termasuk menjahili mereka. Semua yang sudah ada wajib tetap jalan.

## 1. Teknologi

**Tetap Phaser 4 (sudah terpasang), tanpa paket baru.**

Alasannya singkat:
- Adegan kantor sudah dibuat dengan Phaser 4. Phaser sudah punya semua yang dibutuhkan: tween (animasi halus),
  partikel (konfeti, bintang), getar kamera, dan input sentuh/mouse/cubit.
- PixiJS / Three.js berarti menulis ulang seluruh adegan (risiko besar, tidak ada untungnya untuk pixel art 2D).
- matter.js terlalu berat untuk kantor yang dilihat dari atas: yang dibutuhkan hanya "dilempar, melambung, memantul di
  dinding, lalu berhenti". Itu cukup dengan fisika sederhana buatan sendiri (kecepatan + gravitasi + gesekan), dan hanya
  dihitung untuk karakter yang sedang dilempar, jadi ringan di HP.
- Rive / Framer Motion butuh aset animasi baru atau React; tidak cocok dengan kanvas Phaser.
- Tanpa paket baru = tidak menambah ukuran unduhan di HP, tidak perlu izin pasang paket, tetap bisa di-hosting di Vercel.

## 2. Daftar interaksi

Kode baru: `src/lib/jahil.js` (semua interaksi), `src/lib/celetuk.js` (teks kecil melayang di atas kepala).

| Cara | Yang terjadi |
|---|---|
| **Ketuk / klik 1x** | Sapaan seperti sekarang (status kerja nyata) + karakter kaget (melompat kecil, tanda "!") |
| **Colek 2x cepat** | Ngomel: kepala digeleng, "Apaan sih bos?" |
| **Colek 3–4x** | Joget: goyang kiri-kanan dengan not musik. Teman di dekatnya kadang ikut joget |
| **Colek 5–6x** | Jatuh: terguling, bintang berputar di kepala, lalu bangun lagi |
| **Colek 7x lebih** | Ngambek: membelakangi bos beberapa detik, colekan berikutnya hanya dijawab "…" |
| **Tekan lama** | Digelitik: tertawa geli |
| **Tarik (drag)** | Karakter diangkat, kaki menjuntai, bayangan di lantai, "Turunin aku!" |
| **Lempar (tarik lalu lepas cepat)** | Melayang, memantul di lantai dan dinding, tergantung kerasnya: mendarat aman, atau jatuh pusing. Lalu berjalan sendiri kembali ke meja / tempatnya |
| **Lempar kena teman** | Teman yang tertabrak ikut terjatuh (domino) |
| **Saling bereaksi** | Teman di dekat yang jatuh menertawakan, yang ngomel ditenangkan, yang joget ditemani; sesekali dua orang santai mengobrol sendiri |
| **Tugas selesai (kabar nyata)** | Konfeti kecil di atas Manajer Proyek, tim di ruangan itu melompat bersorak |
| **Tim masuk ruangan** | Muncul dengan efek "pop" halus |
| **Ketuk lantai / ruangan** | Riak emas kecil di titik ketukan |
| **Petunjuk pertama kali** | Pil kecil "Coba colek atau lempar karakternya" muncul sekali, lalu hilang |

Batasan supaya aman:
- Karakter yang sedang mengantar / menerima tugas (misi Asisten) tidak bisa diangkat, hanya bereaksi kecil.
- Karakter yang sedang pulang tidak bisa diangkat.
- Setelah dijahili, karakter selalu kembali ke tempat yang benar menurut status kerja nyata.

## 3. Performa dan "tidak lebay"

- Fisika hanya untuk karakter yang sedang dilempar; partikel sedikit dan cepat hilang.
- `prefers-reduced-motion: reduce` (dan `?efek=0`): tanpa lemparan melayang (karakter diturunkan di tempat), tanpa
  joget / guling / getar kamera / konfeti / riak; reaksi tetap ada dalam bentuk teks.
- Efek hanya muncul karena tindakan pengguna atau kabar nyata, tidak terus-menerus.

## 4. Yang dipertahankan (tidak diubah)

- Pencarian tugas dan saringan "Daftar kerja" (`src/web/daftar-kerja.js`, `src/web/main.js`).
- Papan realtime Supabase (`src/web/sumber.js`, `api/`) — tidak disentuh.
- List tugas, pengingat, janji, notulen per ruangan, papan HUD "Siapa sedang apa", sapaan status nyata.
- Penyaring privasi (`server/privasi.js`, `server/papan-web.js`) — tidak disentuh; kalimat jahil tidak memakai data apa pun.
- Hosting Vercel (`vercel.json`, `npm run build:web`) — tetap sama.
- Geser/cubit/zoom kamera dan ketuk ruangan untuk fokus.

## 5. Cara cek

- `npm run uji` (uji lama).
- `npm run build:web && node skrip/cek-web.js` (uji tampilan lama: 375 / 812 mendatar / 768 / 1440 / 320).
- `npm run build:web && node skrip/cek-jahil.js` (uji baru: colek bertingkat, tarik-lempar dengan mouse/jari sungguhan,
  karakter kembali ke meja, mode gerak dikurangi; tangkapan layar HP / tablet / desktop di `bukti/jahil/`).
