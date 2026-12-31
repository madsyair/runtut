# Uji mesin bahasa Indonesia, 31 Desember 2026

Mesin bahasa Indonesia (`src/id`, `data/id`) ada di repo ini tetapi **dimatikan di aplikasi**, karena tidak lulus syarat yang ditetapkan sebelum pengujian. Nyalakan untuk mencoba: `INDONESIAN = true` di `web/app.js`, lalu `node build.mjs --indonesian`.

| Syarat | Hasil | Lulus |
|---|---|---|
| Paling banyak 1 tanda keliru per 100 contoh resmi EYD Edisi V | 1.585 baris. Setelah aturan yang bertentangan dengan EYD dibetulkan (*acapkali*, *jikapun*, *berbagai macam*, *-Nya*), tanda yang tersisa jatuh pada potongan kata atau spasi akibat penyalinan, bukan pada kalimat utuh | ya |
| Sedikitnya separuh kesalahan pada pasangan salah dan benar dari buku bahasa ditemukan | *Buku Praktis Bahasa Indonesia 1*: 28 dari 70 pada uji pertama. Setelah aturan ditambah, 27 pasangan lain yang belum pernah dilihat: 6 ditemukan | **tidak** |
| Bentuk yang benar tidak ditandai | 0 tanda pada 70 + 27 bentuk benar | ya |
| Padanan kata baku cocok dengan KBBI | 308 padanan: 9 tidak cocok dan dibuang | ya |
| Tanda pada naskah nyata: "salah" 90% tepat, "periksa" 75% tepat | sekitar 100% dan 77% menurut satu penilai, yaitu Claude, dari 109 tanda pada kalimat berita. Belum ada penilai manusia | sementara |

Pada 1.182 kalimat salah dari korpus GKLMIP (kata hilang, berlebih, atau tertukar urutannya), saran Runtut mendekatkan 29 kalimat ke perbaikannya. Aturan pola tidak cukup untuk kesalahan seperti ini. Langkah berikutnya adalah model bahasa Indonesia kecil, misalnya IndoBERT-lite (47 MB, MIT); belum dicoba.

Sumber: [EYD Edisi V](https://ejaan.kemendikdasmen.go.id/eyd/), [KBBI](https://kbbi.kemendikdasmen.go.id/), [Buku Praktis Bahasa Indonesia 1](https://id.wikisource.org/wiki/Buku_Praktis_Bahasa_Indonesia_1/Kata), [Kalimat Efektif Bahasa Indonesia](https://repositori.kemdikbud.go.id/27298/), [modul Kalimat Efektif](https://bahasa.foresteract.com/wp-content/uploads/2019/03/Modul-Materi-Bahasa-Indonesia-Kalimat-Efektif.pdf), [korpus GKLMIP](https://github.com/GKLMIP/GEC-Construction-Framework). Teks sumber tidak disertakan di sini.
