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

## Rework, by copy and paste (trial)

One paragraph of your own text can be reworked with an AI service of your choice (ChatGPT, Gemini, Claude, DeepSeek, Copilot). Runtut has no connection to any of them. It replaces numbers, citations, formulas and quotations by codes, you copy the request, paste the answer back, and Runtut puts the values back and compares the claims. Text that was published before, or that comes from another author, gets no request. The design is in [docs/rancangan-susun-ulang.md](docs/rancangan-susun-ulang.md).

Measured with `node eval/lock.mjs test` on papers that were not used to write the rules (TETRA): of 1,516 planned changes, such as a dropped "not", "may" left out, or two values exchanged, none passed without a mark. Because no list of words is complete, every answer that differs from your text also shows all words that are gone, all new words, and every number or citation with other words beside it, and you confirm that you have read them. These are changes of the kinds the program has lists for, so this does not show that it finds every change of meaning. Of 47 paragraphs corrected by professional editors, 8 were refused although most of those edits were sound.

## LibreOffice

`libreoffice/` holds an extension for Writer that underlines the same suggestions while you type, without internet. It brings its own copy of Node.js, so there is one package per system:

```bash
node libreoffice/build.mjs <folder with the unpacked Node.js v26.15.1 downloads> linux-x64
```

Install the `.oxt` from `dist/libreoffice/` with *Tools > Extensions* and restart LibreOffice. The Runtut menu checks the whole document, marks text as English, and shows the status and settings. Only the Linux x64 package has been tested (LibreOffice 24.2); the Windows and macOS packages have never been run.

**Word for Windows** (`word/`, a COM add-in with a pane, for Word 2019 and Microsoft 365): `node word/build.mjs --paket` writes the installer to `word/dist/`; it needs the .NET SDK and NSIS, on Windows or Linux. The add-in reads the document through Word, checks it in the pane, and changes only the letters of a suggestion that you choose, in one step for Undo. The installer, the registration, the pane and the removal were tested on Windows (Intel/AMD and ARM) with a stand-in for Word (`.github/workflows/word.yml`). It has **never been run in the real Word**. Word for the Mac and Word on the web are not supported: their add-ins need a web server. The installer is not signed, so Windows shows a warning.

## Tests

`python3 libreoffice/test/uji.py <file.oxt>` tests the extension in a real LibreOffice. `npm test` runs the language cases, random texts, speed limits and the browser checks (Chromium needed; set `CHROMIUM` to its path if it is not found).

Results on 33 published papers that were not used to write the rules (TETRA corpus, 21,067 words; measured 30 and 31 December 2026):

| | flags per 1,000 words | confirmed by an editor | grammar edits found |
|---|---|---|---|
| Runtut with deep check | 9.8 | 38.8% | 12.3% |
| LanguageTool 6.8 | 25.1 | 14.4% | 9.2% |
| Harper 3.2 | 29.4 | 13.5% | 5.1% |

"Confirmed" means that at least one of three professional editors changed the same words, so it is a lower bound. All three tools miss most of what a human editor corrects. Since that measurement the rules were narrowed; without the deep check, version 0.5.10 gives 5.5 flags per 1,000 words on the same papers, 35.3% confirmed, and finds 5.0% of the grammar edits.

To find rules that are often wrong, Runtut was also run on published abstracts from arXiv and PubMed. Before the narrowing it gave 4.4 suggestions per 1,000 words on 12,000 abstracts. Version 0.5.10 gives 2.9 per 1,000 words on 6,000 PubMed abstracts (1.16 million words) that were used for nothing before; half of these concern British spelling in a text that is set to American English.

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

Baru paket Linux x64 yang sudah diuji (LibreOffice 24.2). Paket Windows dan Mac belum pernah dijalankan. Add-in Word untuk Windows sudah dibuat (folder `word/`, dibangun dengan `node word/build.mjs --paket`), dan pemasangnya sudah diuji di Windows dengan pengganti Word, tetapi belum pernah dijalankan di Word asli.

**Susun ulang (percobaan).** Di tab **Susun ulang**, satu paragraf tulisan Anda dapat disusun ulang dengan bantuan ChatGPT, Gemini, Claude, DeepSeek, atau Copilot lewat salin-tempel. Runtut tidak tersambung ke layanan itu.

1. Letakkan kursor di paragraf, tekan **Susun ulang bagian ini**, dan pilih asal teksnya.
2. Tekan **Salin permintaan**, lalu tempelkan di layanan AI. Angka, sitasi, dan kutipan sudah diganti kode.
3. Salin jawabannya, tempelkan di Runtut, dan tekan **Periksa jawaban**. Runtut menolak jawaban yang mengubah angka, sitasi, atau kekuatan klaim yang dikenalinya, dan menampilkan semua kata yang hilang, kata baru, dan angka yang berpindah.
4. Baca setiap perubahan, centang bahwa Anda sudah membacanya, lalu tekan **Pakai di naskah**. Tab **Ringkasan** menyiapkan pernyataan pemakaian AI untuk jurnal.

**Membuat sendiri dari kode sumber:** pasang [Node.js](https://nodejs.org) 20 atau yang lebih baru, lalu jalankan perintah pada bagian *Run it*.

Runtut masih purwarupa. Baca setiap saran sebelum menerimanya.
