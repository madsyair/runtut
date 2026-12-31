# Runtut

**Runtut: Usage, Notation, Tone, Uniformity, Terminology.** A writing checker for academic manuscripts. The manuscript is checked on your own device.

*Petunjuk bahasa Indonesia ada [di bawah](#bahasa-indonesia).*

> Status: prototype 0.4, under active testing. Read every suggestion before you accept it.

## What it checks

| Group | Examples |
|---|---|
| **U**sage | agreement, articles, prepositions, word forms, and the patterns Indonesian writers meet most |
| **N**otation | p values, decimal comma, percentage points, units, "et al.", table and figure labels |
| **T**one | informal words, contractions, overclaiming, wordiness |
| **U**niformity | spelling variant, one form per term, citations against the reference list |
| **T**erminology | wording for your field: statistics, official statistics, economics, demography, social sciences, medicine, engineering, computer science, education, natural sciences |

It opens .docx, .tex, .md and .txt, leaves LaTeX and formulas alone, and has a phrase bank and explanations in English and Indonesian. An optional deep check runs a small language model on the device. The offline copy needs no internet connection for any of this.

## Run it

Needs Node.js 20 or newer.

```bash
git clone https://github.com/madsyair/runtut
cd runtut
npm install
npm run build
```

- `dist/offline/Runtut/Runtut.html` opens with a double click, without a server or internet connection.
- `dist/online/` is the same app for a web server.
- Check a file from the command line: `node check.mjs --field statistics < manuscript.txt`

## LibreOffice

`libreoffice/` holds an extension for Writer that underlines the same suggestions while you type, without internet. It brings its own copy of Node.js, so there is one package per system:

```bash
node libreoffice/build.mjs <folder with the unpacked Node.js v26.15.1 downloads> linux-x64
```

Install the `.oxt` from `dist/libreoffice/` with *Tools > Extensions* and restart LibreOffice. The Runtut menu checks the whole document, marks text as English, and shows the status and settings. Only the Linux x64 package has been tested (LibreOffice 24.2); the Windows and macOS packages have never been run. An add-in for Word is [designed](docs/rancangan-addin.md) but not built.

## Tests

`python3 libreoffice/test/uji.py <file.oxt>` tests the extension in a real LibreOffice. `npm test` runs the language cases, random texts, speed limits and the browser checks (Chromium needed; set `CHROMIUM` to its path if it is not found).

Results on 33 published papers that were not used to write the rules (TETRA corpus, 21,067 words; measured 30 and 31 December 2026):

| | flags per 1,000 words | confirmed by an editor | grammar edits found |
|---|---|---|---|
| Runtut with deep check | 9.8 | 38.8% | 12.3% |
| LanguageTool 6.8 | 25.1 | 14.4% | 9.2% |
| Harper 3.2 | 29.4 | 13.5% | 5.1% |

"Confirmed" means that at least one of three professional editors changed the same words, so it is a lower bound. All three tools miss most of what a human editor corrects.

## Licence

[MIT](LICENSE), © 2026 Achmad Syahrul Choir. Parts by others: [THIRD-PARTY.md](THIRD-PARTY.md). Most of the code was written with Claude (Anthropic).

## Bahasa Indonesia

Runtut memeriksa naskah ilmiah berbahasa Inggris: tata bahasa, notasi, nada, keseragaman, dan istilah sesuai bidang riset. Pemeriksaan berjalan di perangkat Anda. Pemeriksa naskah berbahasa Indonesia sudah dibuat tetapi dimatikan karena [belum lulus uji](docs/uji-bahasa-indonesia.md).

**Halaman luring (Windows, Mac, Linux).** Jika Anda menerima berkas `Runtut-luring-….zip`:

1. Ekstrak zip itu ke satu folder. Jangan membuka halamannya dari dalam zip.
2. Klik dua kali `Runtut.html`. Halaman terbuka di peramban, tanpa internet.

**LibreOffice Writer.** Pilih berkas `.oxt` yang sesuai: `win-x64` untuk kebanyakan komputer Windows, `linux-x64` untuk Ubuntu, `darwin-arm64` untuk Mac dengan cip Apple.

1. Buka LibreOffice, lalu menu **Perkakas > Ekstensi > Tambah** dan pilih berkas `.oxt` itu.
2. Tutup LibreOffice dan buka lagi.
3. Buka naskah. Kalau teksnya belum bertanda bahasa Inggris, pilih **Runtut > Tandai teks sebagai bahasa Inggris**.
4. Klik kanan kata yang bergaris bawah untuk melihat saran. **Runtut > Periksa seluruh dokumen** memeriksa singkatan, keseragaman ejaan, dan sitasi terhadap daftar pustaka.

Baru paket Linux x64 yang sudah diuji (LibreOffice 24.2). Paket Windows dan Mac belum pernah dijalankan. Add-in Word baru berupa [rancangan](docs/rancangan-addin.md).

**Membuat sendiri dari kode sumber:** pasang [Node.js](https://nodejs.org) 20 atau yang lebih baru, lalu jalankan perintah pada bagian *Run it*.

Runtut masih purwarupa. Baca setiap saran sebelum menerimanya.
