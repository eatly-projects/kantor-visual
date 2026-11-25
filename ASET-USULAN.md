# Usulan Aset Gratis (belum diunduh)

Disusun 25 Nov 2026. **Belum ada yang diunduh.** Claude akan meminta izin Lutfi sebelum mengunduh apa pun. Semua di bawah ini gratis.

> Catatan jujur: situs **itch.io** tidak bisa dibuka dari lingkungan ini (koneksi ditolak), dan **OpenGameArt** menolak akses otomatis (HTTP 403). Lisensi untuk aset dari dua situs itu diambil dari riset 25 Nov (`../riset-alat-kantor-visual.md`) dan hasil pencarian, **belum dicek ulang langsung di halamannya**. Ukuran berkasnya juga belum bisa dicek. Sebaiknya Lutfi membuka halamannya sekali di browser sebelum mengizinkan unduhan.

## Daftar

| No | Nama | Alamat | Lisensi | Perkiraan ukuran | Untuk apa | Prioritas |
|---|---|---|---|---|---|---|
| 1 | **Pixel Agents: lemari baju karakter + furnitur bawaan** | [github.com/pixel-agents-hq/pixel-agents](https://github.com/pixel-agents-hq/pixel-agents) (folder `webview-ui/src/characters/art/` dan `webview-ui/public/assets/`) | **MIT** (dicek langsung) | ±300 KB (141 berkas PNG, 306.781 byte, menurut GitHub API) | Karakter yang bisa diatur badan, rambut, baju, jenggot, aksesori; animasi jalan, duduk, mengetik, membaca. Furnitur 16 px: meja, PC, kursi, sofa, rak buku, papan tulis, tanaman, lantai, karpet. | **1 (utama)** |
| 2 | **Kenney Roguelike Indoor** | [opengameart.org/content/roguelike-indoor-pack](https://opengameart.org/content/roguelike-indoor-pack) | **CC0** (menurut riset, belum dicek ulang) | belum dicek (paket Kenney biasanya di bawah 1 MB) | 480 sprite interior 16×16 (dapur, meja, kursi, sofa) untuk ruangan yang lebih beragam | 2 |
| 3 | **Office Worker Sprites** | [opengameart.org/node/131119](https://opengameart.org/node/131119) | **CC-BY** (menurut riset, belum dicek ulang). Wajib mencantumkan nama pembuat. | belum dicek | 4 pekerja kantor 16×16: jalan, **mengetik**, mencetak, minum; plus komputer dan dispenser | 3 (cadangan karakter) |
| 4 | **Pixel Worker "Fukushima"** | [opengameart.org/content/pixel-worker-sprite-fukushima](https://opengameart.org/content/pixel-worker-sprite-fukushima) | **CC0** (menurut riset, belum dicek ulang) | belum dicek | Pekerja jalan 4 arah + animasi kerja | 4 (cadangan) |
| 5 | **Kenney RPG Urban Pack** | [kenney.nl/assets/rpg-urban-pack](https://kenney.nl/assets/rpg-urban-pack) | **CC0** (menurut riset, belum dicek ulang) | belum dicek | Tile kota 16×16 + 6 karakter jalan 4 arah. Berguna kalau nanti ada halaman luar gedung atau lorong antar-ruangan. | 5 (opsional) |
| 6 | **Keyboard soundpack 1** | [opengameart.org/content/keyboard-soundpack-1-typing-and-single-keystrokes](https://opengameart.org/content/keyboard-soundpack-1-typing-and-single-keystrokes) | **CC0** (menurut riset, belum dicek ulang) | belum dicek | Bunyi mengetik saat karakter mengetik | 6 (suara, opsional) |
| 7 | **Laptop typing** | [opengameart.org/node/190926](https://opengameart.org/node/190926) | **CC0** (menurut riset, belum dicek ulang) | belum dicek | Rekaman orang mengetik di laptop | 7 (suara, opsional) |

**Saran urutan:** unduh nomor 1 dulu (satu gaya 16 px, lisensi paling jelas, kecil). Nomor 2 kalau butuh furnitur tambahan. Nomor 3 sampai 7 hanya kalau dibutuhkan.

## Cek lisensi gambar Pixel Agents dan dasarnya (JIK-A-4 Metro City)

Hanya dibaca, tidak diunduh.

**Pixel Agents** ([repo](https://github.com/pixel-agents-hq/pixel-agents)), dicek langsung 25 Nov 2026:
- Lisensi repo: **MIT**. Berkas `LICENSE`: "Copyright (c) 2026 Pablo De Lucca". 10.379 bintang, terakhir diperbarui 20 Nov 2026.
- README: "The pixel art is based on the amazing work of [JIK-A-4, Metro City](https://jik-a-4.itch.io/metrocity-free-topdown-character-pack)." Bagian License README: "Pixel Agents is available under the MIT License."
- Seluruh isi repo (856 berkas) **tidak punya berkas lisensi atau kredit terpisah untuk gambar**. Artinya gambar ikut lisensi MIT repo.
- `docs/external-assets.md` tidak menjelaskan asal-usul gambar furnitur bawaan. Halaman itu hanya menyarankan paket luar "Office Interior Tileset" dari Donarg, yang **berbayar dan tidak ikut di repo** (tidak kita pakai).
- **Kewajiban kalau dipakai:** sertakan teks lisensi MIT beserta baris hak cipta Pablo De Lucca, misalnya di berkas `KREDIT.md`.

**JIK-A-4 MetroCity, Free Top Down Character Pack** ([itch.io](https://jik-a-4.itch.io/metrocity-free-topdown-character-pack)):
- Halaman itch.io **tidak bisa dibuka** dari sini, jadi temuan ini dari hasil pencarian (deskripsi paket dan jawaban pembuat di kolom komentar), **belum dicek langsung**:
  - Harga "Name your own price", artinya boleh gratis.
  - Deskripsi: gratis untuk game top-down, boleh dipakai sesuka pemakai. Kredit **tidak wajib**, tetapi dihargai.
  - Pembuat menjawab di komentar bahwa **pemakaian komersial boleh**.
  - Tidak ditemukan nama lisensi resmi (misalnya CC0) untuk paket karakter ini. Paket lingkungan MetroCity yang lain memakai CC0, tetapi itu paket berbeda.
- **Kesimpulan:** risiko kecil. Saran: tetap cantumkan kredit "JIK-A-4, MetroCity" bersama kredit Pixel Agents. Sebelum mengunduh, Lutfi bisa membuka halaman itch.io-nya sekali di browser untuk memastikan.

## Yang tidak boleh dipakai

- Gambar **Pixel Agent Desk**: lisensi gambarnya tertutup.
- Paket berbayar apa pun (LimeZu, Donarg, dan lain-lain).
