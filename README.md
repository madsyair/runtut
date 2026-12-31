# Runtut

**Runtut: Usage, Notation, Tone, Uniformity, Terminology.** A writing checker for academic manuscripts. The manuscript is checked on your own device.

*Petunjuk bahasa Indonesia ada [di bawah](#bahasa-indonesia).*

> Status: prototype 0.3, under active testing. Read every suggestion before you accept it.

## What it checks

| Group | Examples |
|---|---|
| **U**sage | agreement, articles, prepositions, word forms, and the patterns Indonesian writers meet most |
| **N**otation | p values, decimal comma, percentage points, units, "et al.", table and figure labels |
| **T**one | informal words, contractions, overclaiming, wordiness |
| **U**niformity | spelling variant, one form per term, citations against the reference list |
| **T**erminology | wording for your field: statistics, official statistics, economics, demography, social sciences, medicine, engineering, computer science, education, natural sciences |

It opens .docx, .tex, .md and .txt, leaves LaTeX and formulas alone, and has a phrase bank and explanations in English and Indonesian. An optional deep check runs a small language model on the device. An optional Rewrite tab works only when the page is opened on claude.ai; it sends the passage you choose to Claude.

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

## Tests

`npm test` runs the language cases, random texts, speed limits and the browser checks (Chromium needed; set `CHROMIUM` to its path if it is not found).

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

1. Pasang [Node.js](https://nodejs.org) 20 atau yang lebih baru.
2. Jalankan perintah pada bagian *Run it*.
3. Buka `dist/offline/Runtut/Runtut.html` dengan klik dua kali.

Runtut masih purwarupa. Baca setiap saran sebelum menerimanya.
