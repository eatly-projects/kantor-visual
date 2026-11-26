# Kredit Aset

Semua aset yang dipakai kantor ini gratis. Daftar di bawah mencatat asal, pembuat, dan lisensinya.

## 1. Pixel Agents: lemari baju karakter dan furnitur

- **Sumber:** [github.com/pixel-agents-hq/pixel-agents](https://github.com/pixel-agents-hq/pixel-agents), cabang `main`, diunduh 26 Nov 2026.
- **Pembuat:** Pablo De Lucca dan kontributor Pixel Agents.
- **Lisensi:** MIT (teks lengkap di bawah).
- **Disimpan di:** `aset-unduhan/pixel-agents/` (165 berkas, ±420 KB). Isinya bagian gambar karakter (`webview-ui/src/characters/art/`), furnitur, lantai, dinding, karpet, hewan peliharaan (`webview-ui/public/assets/`), `characters.png`, dan berkas `LICENSE` asli.
- **Dipakai untuk:**
  - Karakter tim (Manajer Proyek, Engineer, Tester, Desainer, Asisten Pribadi), dirakit dari bagian lemari baju dan diwarnai ulang oleh `skrip/aset/karakter.js`.
  - Furnitur: meja, kursi, sofa, meja kopi, tanaman, rak buku, papan tulis, lukisan, tempat sampah, meja rapat, dan bangku. Sebagian diwarnai ulang (misalnya sofa jadi beludru hijau atau kulit cokelat) oleh `skrip/aset/perabot.js`.
- Hasil olahannya ada di `public/aset/karakter.png` dan `public/aset/perabot.png`.

```
MIT License

Copyright (c) 2026 Pablo De Lucca

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 2. JIK-A-4, MetroCity: dasar gambar karakter

- Menurut README Pixel Agents, gambar karakternya "based on the amazing work of JIK-A-4, Metro City".
- **Sumber asli:** [MetroCity – Free Top Down Character Pack](https://jik-a-4.itch.io/metrocity-free-topdown-character-pack) oleh **JIK-A-4**.
- **Ketentuan** (dari hasil pencarian, karena halaman itch.io tidak bisa dibuka dari sini):
  - harganya "name your own price", jadi boleh gratis;
  - boleh dipakai untuk proyek komersial (jawaban pembuat di kolom komentar);
  - kredit tidak wajib, tetapi dihargai.
- Kami tetap mencantumkan kredit ini: **Karakter berdasarkan MetroCity oleh JIK-A-4.**

## 3. Buatan sendiri (kode)

Berikut ini digambar dengan kode di folder `skrip/aset/`, tanpa aset luar:
- tileset lantai (kayu, marmer, teraso, marmer gelap, parket bar), karpet berbingkai emas, dinding luar, jendela pemandangan kota siang dan malam, dinding kaca, dan lift;
- meja bar, mesin kopi, kursi bar, lampu gantung, meja resepsionis, meja dan kursi eksekutif, akuarium, air mancur, laptop, tablet gambar, papan klip, dan lampu meja;
- ikon gelembung di atas kepala.

## 4. Pustaka program

Phaser 4 (MIT), phaser4-rex-plugins (MIT), easystarjs (MIT), ws (MIT), chokidar (MIT), Vite (MIT), @napi-rs/canvas (MIT), free-tex-packer-core (MIT), sharp (Apache-2.0), dan Playwright (Apache-2.0).
