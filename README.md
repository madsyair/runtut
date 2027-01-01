# Runtut

**Runtut: Usage, Notation, Tone, Uniformity, Terminology.** A writing checker for academic manuscripts. The manuscript is checked on your own device.

*Petunjuk bahasa Indonesia ada [di bawah](#bahasa-indonesia).*

> Version 0.6.4, a prototype under active testing. Read every suggestion before you accept it.

Runtut works offline, in three forms with the same checker inside:

| Form | File | Tested on |
|---|---|---|
| Page in your browser | `Runtut-luring-<version>.zip`, open `Runtut.html` | Chromium on Linux |
| LibreOffice Writer | `Runtut-<version>-<system>.oxt`: `win-x64`, `win-arm64`, `linux-x64`, `linux-arm64`, `darwin-x64`, `darwin-arm64` | Linux x64 (LibreOffice 24.2), Windows x64 and ARM (LibreOffice 26.8); the Linux ARM and macOS packages have never been run |
| Word 2019 and Microsoft 365 for Windows | `Runtut-Word-<version>-Setup.exe` | Windows on Intel/AMD and ARM, with a stand-in for Word; **never in the real Word** |

There are no ready-made files on GitHub yet; the sections below say how to build each one. Only English manuscripts are checked. The checker for Indonesian is switched off because it [did not pass its test](docs/uji-bahasa-indonesia.md).

## What it checks

| Group | Examples |
|---|---|
| **U**sage | agreement, articles, prepositions, word forms, and the patterns Indonesian writers meet most |
| **N**otation | p values, decimal comma, percentage points, units, "et al.", table and figure labels |
| **T**one | informal words, contractions, overclaiming, wordiness |
| **U**niformity | spelling variant, one form per term, citations against the reference list |
| **T**erminology | wording for your field: statistics, official statistics, economics, demography, social sciences, medicine, engineering, computer science, education, natural sciences |

The page opens .docx, .tex, .md and .txt, leaves LaTeX and formulas alone, and has a phrase bank and explanations in English and Indonesian. An optional deep check, off until you choose it in the settings, runs a small language model on your device. It is part of the page only, not of the add-ins. None of this needs an internet connection.

## Build the page

Needs Node.js 20 or newer.

```bash
git clone https://github.com/madsyair/runtut
cd runtut
npm install
npm run build
```

- `dist/offline/Runtut/Runtut.html` opens with a double click, without a server or internet connection.
- Check a file from the command line: `node check.mjs --field statistics < manuscript.txt`

## Rework, by copy and paste (trial)

One paragraph of your own text can be reworked with an AI service of your choice (ChatGPT, Gemini, Claude, DeepSeek, Copilot). Runtut has no connection to any of them. It replaces numbers, citations, formulas and quotations by codes, you copy the request, paste the answer back, and Runtut puts the values back and compares the claims. Text that was published before, or that comes from another author, gets no request. The design is in [docs/rancangan-susun-ulang.md](docs/rancangan-susun-ulang.md).

Measured with `node eval/lock.mjs test` on papers that were not used to write the rules (TETRA): of 1,516 planned changes, such as a dropped "not", "may" left out, or two values exchanged, none passed without a mark. Because no list of words is complete, every answer that differs from your text also shows all words that are gone, all new words, and every number or citation with other words beside it, and you confirm that you have read them. These are changes of the kinds the program has lists for, so this does not show that it finds every change of meaning. Of 47 paragraphs corrected by professional editors, 8 were refused although most of those edits were sound.

## LibreOffice

`libreoffice/` holds an extension for Writer that underlines the same suggestions while you type, without internet. It brings its own copy of Node.js, so there is one package per system:

```bash
node libreoffice/build.mjs <folder with the unpacked Node.js v26.15.1 downloads> linux-x64
```

Install the `.oxt` from `dist/libreoffice/` with *Tools > Extensions* and restart LibreOffice. The Runtut menu checks the whole document, marks text as English, and shows the status and settings. Installing, checking a document, restarting and removing pass on Linux x64, Windows x64 and Windows ARM, also in folders with unusual names ([workflow](.github/workflows/libreoffice.yml)). The Linux ARM and macOS packages have never been run.

To remove it: *Tools > Extensions*, choose Runtut, *Remove*.

## Word for Windows

<img src="docs/panel-word.png" width="300" alt="The Runtut pane with four suggestions, each with a button for the replacement, Ignore, and Ignore this rule">

`word/` holds a COM add-in with a Runtut tab and a pane. It reads the document through Word and lists the suggestions in the pane. A click on a suggestion selects its place in the document; the button changes only those letters, in one step for Undo. Equations, and the citations, cross-references and reference lists that Word or a reference manager inserted, are left alone. The add-in installs for your own account, without administrator rights.

```bash
npm install
node word/build.mjs --paket
```

This writes the installer to `word/dist/`, on Windows or Linux; it needs the .NET 8 SDK and NSIS. The pane needs the Microsoft Edge WebView2 Runtime, which most Windows computers have. The installer is not signed, so Windows shows a warning. To remove Runtut, close Word and use *Settings > Apps*.

Installation, registration, the pane and removal pass on real Windows with a stand-in for Word ([workflow](.github/workflows/word.yml)), also in folders with an apostrophe, `&`, `#`, `%`, accented or Japanese letters, and in a path of about 190 characters. Word for the Mac and Word on the web are not supported: their add-ins need a web server.

## Tests

`python3 libreoffice/test/uji.py <file.oxt>` tests the extension in a real LibreOffice. `npm test` runs the language cases, random texts, speed limits and the browser checks (Chromium needed; set `CHROMIUM` to its path if it is not found). For the Word add-in, `dotnet build word/test/addin -c Release` and then `word/test/addin/bin/Release/net48/Uji.exe` (with `mono` on Linux) test the part that changes the document, and `node word/test/panel.mjs` tests the pane.

Results on 33 published papers that were not used to write the rules (TETRA corpus, 21,067 words; measured 30 and 31 December 2026):

| | flags per 1,000 words | confirmed by an editor | grammar edits found |
|---|---|---|---|
| Runtut with deep check, page only | 9.8 | 38.8% | 12.3% |
| Runtut 0.5.10, rules only | 5.5 | 35.3% | 5.0% |
| LanguageTool 6.8 | 25.1 | 14.4% | 9.2% |
| Harper 3.2 | 29.4 | 13.5% | 5.1% |

"Confirmed" means that at least one of three professional editors changed the same words, so it is a lower bound. All three tools miss most of what a human editor corrects. The deep check was measured before the rules were narrowed in 0.5.10. The rules have not changed since then, so the second row also holds for 0.6.4, and it is the one that counts for the add-ins. Runtut has not been compared with Grammarly.

To find rules that are often wrong, Runtut was also run on published abstracts from arXiv and PubMed. Before the narrowing it gave 4.4 suggestions per 1,000 words on 12,000 abstracts. Version 0.5.10 gives 2.9 per 1,000 words on 6,000 PubMed abstracts (1.16 million words) that were used for nothing before; half of these concern British spelling in a text that is set to American English.

## Licence

[MIT](LICENSE), © 2026 Achmad Syahrul Choir. Parts by others: [THIRD-PARTY.md](THIRD-PARTY.md). Most of the code was written with Claude (Anthropic).

## Bahasa Indonesia

**Versi 0.6.4, purwarupa.** Runtut memeriksa naskah ilmiah berbahasa Inggris: tata bahasa, notasi, nada, keseragaman, dan istilah sesuai bidang riset. Pemeriksaan berjalan di komputer Anda, tanpa internet. Pemeriksa naskah berbahasa Indonesia sudah dibuat tetapi dimatikan karena [belum lulus uji](docs/uji-bahasa-indonesia.md).

Pilih berkas sesuai tempat Anda menulis. Berkas siap pakai belum tersedia di GitHub; cara membuatnya ada di bagian bahasa Inggris di atas.

| Tempat menulis | Berkas | Sudah diuji di |
|---|---|---|
| Peramban | `Runtut-luring-<versi>.zip` | Chromium di Linux |
| LibreOffice Writer | `Runtut-<versi>-<sistem>.oxt` | Linux x64 (LibreOffice 24.2), Windows x64 dan ARM (LibreOffice 26.8); paket Linux ARM dan macOS belum pernah dijalankan |
| Word 2019 dan Microsoft 365 di Windows | `Runtut-Word-<versi>-Setup.exe` | Windows Intel/AMD dan ARM dengan pengganti Word; **belum pernah di Word asli** |

**Halaman luring (Windows, Mac, Linux).** Jika Anda menerima berkas `Runtut-luring-….zip`:

1. Ekstrak zip itu ke satu folder. Jangan membuka halamannya dari dalam zip.
2. Klik dua kali `Runtut.html`. Halaman terbuka di peramban, tanpa internet.

**LibreOffice Writer.** Pilih berkas `.oxt` yang sesuai: `win-x64` untuk kebanyakan komputer Windows, `linux-x64` untuk Ubuntu, `darwin-arm64` untuk Mac dengan cip Apple.

1. Buka LibreOffice, lalu menu **Perkakas > Ekstensi > Tambah** dan pilih berkas `.oxt` itu.
2. Tutup LibreOffice dan buka lagi.
3. Buka naskah. Kalau teksnya belum bertanda bahasa Inggris, pilih **Runtut > Tandai teks sebagai bahasa Inggris**.
4. Klik kanan kata yang bergaris bawah untuk melihat saran. **Runtut > Periksa seluruh dokumen** memeriksa singkatan, keseragaman ejaan, dan sitasi terhadap daftar pustaka.

Untuk mencopotnya: **Perkakas > Ekstensi**, pilih Runtut, lalu **Hapus**.

**Word untuk Windows.**

1. Tutup Word, lalu jalankan `Runtut-Word-<versi>-Setup.exe`. Hak administrator tidak diperlukan. Windows memberi peringatan karena pemasangnya belum bertanda tangan digital: pilih **More info**, lalu **Run anyway**.
2. Buka salinan naskah di Word, pilih tab **Runtut**, lalu **Periksa**. Daftar saran muncul di panel.
3. Klik sebuah saran untuk melihat tempatnya di naskah, atau klik kata penggantinya untuk mengganti. Setiap penggantian dapat diurungkan dengan Undo. Rumus tidak diubah, begitu pula sitasi, rujukan silang, dan daftar pustaka yang disisipkan Word atau aplikasi sitasi seperti Zotero.

Untuk mencopotnya: tutup Word, lalu buka **Settings > Apps** di Windows. Word untuk Mac dan Word di web tidak didukung.

**Susun ulang (percobaan).** Di tab **Susun ulang**, satu paragraf tulisan Anda dapat disusun ulang dengan bantuan ChatGPT, Gemini, Claude, DeepSeek, atau Copilot lewat salin-tempel. Runtut tidak tersambung ke layanan itu.

1. Letakkan kursor di paragraf, tekan **Susun ulang bagian ini**, dan pilih asal teksnya.
2. Tekan **Salin permintaan**, lalu tempelkan di layanan AI. Angka, sitasi, dan kutipan sudah diganti kode.
3. Salin jawabannya, tempelkan di Runtut, dan tekan **Periksa jawaban**. Runtut menolak jawaban yang mengubah angka, sitasi, atau kekuatan klaim yang dikenalinya, dan menampilkan semua kata yang hilang, kata baru, dan angka yang berpindah.
4. Baca setiap perubahan, centang bahwa Anda sudah membacanya, lalu tekan **Pakai di naskah**. Tab **Ringkasan** menyiapkan pernyataan pemakaian AI untuk jurnal.

**Membuat sendiri dari kode sumber:** pasang [Node.js](https://nodejs.org) 20 atau yang lebih baru, lalu jalankan perintah pada bagian *Build the page*.

Baca setiap saran sebelum menerimanya.
