# Rancangan "Susun ulang" di Runtut (draf 1, 31 Desember 2026, belum dibuat)

Dasar: rancangan parafrase v4.2 dan keputusan pemilik: untuk ChatGPT, Gemini, DeepSeek, Claude, Copilot, dan layanan lain dipakai **salin-tempel saja**. Runtut tetap luring: tanpa masuk akun, kunci API, atau panggilan jaringan. Hanya naskah bahasa Inggris. Tahap pertama hanya di halaman luring; Word dan LibreOffice menyusul.

Tujuan: penulis menyusun ulang tulisannya sendiri tanpa mengubah klaim. Runtut tidak pernah menyebut hasilnya "aman", "lolos", "sama maknanya", atau "bebas plagiat". Ia menandai perubahan yang dikenalinya dan mengatakan apa yang tidak dapat dikenalinya.

## 1. Alur di layar (tab "Susun ulang")

1. Penulis memilih bagian atau menaruh kursor di satu paragraf (15 sampai 3.000 karakter, satu paragraf, bukan daftar pustaka). Bagian itu ditampilkan.
2. **Asal teks** ditanyakan, tanpa pilihan bawaan, untuk tiap bagian baru: "Tulisan saya sendiri" atau "Dari sumber lain". Untuk "Dari sumber lain" tidak ada permintaan untuk AI. Yang tersedia hanya pembandingan fakta dan apakah sitasinya ada, dengan saran: kutip dengan tanda petik, atau tulis dengan kata sendiri dari pemahaman dan tetap beri sitasi.
3. Dua jalan:
   - **"Saya tulis ulang sendiri"**: kotak teks berisi salinan bagian itu. Hasilnya dibandingkan (bagian 4).
   - **"Minta bantuan AI pilihan saya"**: tujuan "Lebih jelas" (bawaan) atau "Lebih ringkas", lalu Runtut menyusun permintaan. Kotak menampilkan **persis seluruh teks yang akan disalin**. Di atas tombol Salin: "Teks ini akan keluar dari komputer Anda ketika Anda menempelkannya di layanan AI. Angka dan sitasi sudah diganti penanda; kalimat lainnya terbaca oleh layanan itu. Jangan lakukan untuk naskah rahasia atau naskah orang lain yang sedang Anda telaah."
4. Penulis menempelkan jawaban AI di kotak kedua. Runtut memulihkan nilai, memeriksa, lalu menampilkan beda kata dan tandanya.
5. "Pakai di naskah" mengganti bagian itu sebagai satu langkah Urungkan. Bila teks asal di naskah sudah berubah, tombol ini mati dan Runtut memintanya diulang.

Tidak ada pemrosesan massal, "terima semua", skor kemiripan, skor AI, atau tujuan "lebih berbeda"/"humanize".

## 2. Kunci (`src/lock.js`, dipakai juga oleh add-in nanti)

`lock(teks, istilah) → { teks, nilai: [{ tanda, jenis, nilai }] }` dan `unlock`. Sifat wajib: `unlock(lock(t)) === t` untuk semua t, termasuk naskah yang sudah memuat ⟦ atau ⟧ (diloloskan lebih dahulu).

| Jenis | Penanda | Isi |
|---|---|---|
| sitasi | ⟦C1⟧ | (Smith, 2020; Lee et al., 2021), "Smith (2020)" sebagai satu kesatuan, [3–5], \cite{…}, [@kunci] |
| angka | ⟦N2⟧ | angka beserta satuan, tanda dan pembanding: "p < 0.05", "12.5%", "−0.42", "5 mg", "n = 40", rentang, bilangan dengan huruf dari dua ke atas |
| rumus | ⟦F3⟧ | $…$, \[…\], perintah LaTeX, [MATH] |
| kutipan | ⟦Q4⟧ | teks di dalam tanda petik ganda |
| lain | ⟦L5⟧ | URL, DOI, rujukan "Table 2", "Figure 1a", "Equation (3)" |

Satu deret nomor untuk semua jenis. Istilah dan singkatan **tidak** diganti penanda, karena AI memerlukannya untuk memahami kalimat; istilah itu dicantumkan di permintaan sebagai "keep exactly" dan diperiksa sesudahnya. Istilah diambil dari definisi singkatan di naskah, kamus pengguna, dan daftar bidang, yang memang ada di bagian itu.

## 3. Permintaan yang disalin

Bahasa Inggris, pendek, sama untuk semua layanan: tugas (sunting satu paragraf karya ilmiah, bidang, ragam ejaan, tujuan), larangan (jangan menambah fakta, sumber, atau klaim; jangan mengubah tingkat kepastian; tiap penanda ⟦…⟧ harus ada tepat sekali dengan urutan yang sama; istilah tetap), arti huruf penanda, bentuk jawaban (hanya paragraf hasil, di antara baris `<<<` dan `>>>`), lalu paragrafnya. Teks naskah disebut sebagai data. Judul naskah, nama berkas, dan paragraf tetangga tidak ikut. Penulis boleh menyunting permintaan itu sebelum menyalin.

## 4. Menerima tempelan

1. Ambil isi di antara `<<<` dan `>>>`. Bila tidak ada: buang pagar kode, kalimat pembuka yang berakhir dengan ":" pada baris sendiri, dan penutup seperti "Let me know …". Yang dibuang ditampilkan ("Tidak dipakai: …") agar penulis dapat memeriksanya.
2. Bila tempelan sama dengan permintaan yang tadi disalin: "Ini permintaannya, bukan jawabannya."
3. Penanda dicocokkan longgar pada bentuknya saja (⟦C1⟧, [[C1]], 【C1】, ⟦ C1 ⟧), tidak pada nomor atau hurufnya.
4. Penanda yang hilang: bila **semua** nilai penanda yang hilang ada di teks tepat satu kali sebagai satuan utuh dan seluruh urutannya sama, penanda dipasang kembali. Selain itu ditolak.
5. **Ditolak** (tidak bisa dipakai di naskah; alasannya dan tempatnya disebutkan): penanda hilang, berganda, berubah, tertukar urutan, atau tidak dikenal; angka baru; sitasi baru; istilah tetap hilang; negasi bertambah atau berkurang; kepastian naik (may → does; suggest → prove; associated with → causes); pengecualian tanpa padanan; lebih dari satu paragraf.
6. **Disorot** (boleh dipakai setelah penulis menandai "Sudah saya baca"): kepastian turun, arah, kelompok, verba pelaporan, "such as" menjadi "namely", keterangan yang hilang, nama baru, panjang berubah lebih dari 40%.
7. Nilai dipulihkan dengan `unlock`, lalu `compare` dijalankan pada teks asal dan hasil akhir. Hasil akhir juga diperiksa oleh mesin Runtut biasa.
8. Bila tidak ada yang ditandai: "Tidak ada perubahan yang dikenali pada angka, sitasi, istilah, negasi, dan kepastian. Runtut tidak dapat mengenali peran yang tertukar atau makna yang bergeser halus. Baca sendiri sebelum memakainya."

Negasi dan pengecualian dibandingkan sebagai kelompok berpadanan ("unless" = "except when" = "if … not"; "do not" = "does not" = "fail to"; "insignificant" = "not significant"), supaya penulisan ulang yang setia tidak ikut ditolak.

## 5. Pernyataan penggunaan AI dan catatan

Setiap hasil AI yang dipakai dihitung (`doc.ai`). Penulis memilih nama layanannya dari daftar atau mengetiknya; tab Ringkasan menyusun draf pernyataan dengan nama itu. Penulis diingatkan memeriksa aturan jurnalnya. Tidak ada isi naskah atau jawaban AI yang disimpan di luar naskah itu sendiri.

## 6. Keamanan

Tempelan adalah teks asing: hanya ditampilkan sebagai teks (`textContent`), dibatasi 20.000 karakter, karakter tersembunyi dan arah tulisan dibuang dan disebutkan. Semua pola dibuat linear dan diuji dengan masukan 20.000 karakter yang disusun untuk memacetkan. CSP halaman tetap melarang semua sambungan. Tidak ada tautan otomatis ke layanan AI, supaya tidak ada teks yang ikut dalam alamat.

## 7. Model di Setelan

Bawaan: "Tanpa model". "Pemeriksaan mendalam" memakai model kecil yang sudah ada di folder. Pemeriksa makna 5,8 GB (perlu sekitar 11 GB RAM) belum dibuat dan hanya akan ditawarkan bila lulus syarat v4.2 bagian 4; ia hanya boleh menambah tanda.

## 8. Syarat lulus tahap ini

- `unlock(lock(t)) === t` pada 1.000 paragraf acak dan semua naskah uji.
- Untuk tiap kelas tertutup (angka/satuan, sitasi, rumus, istilah, negasi, pengecualian, kepastian naik) sedikitnya 300 perubahan buatan dari kalimat yang tidak dipakai menyusun aturan: semuanya ditolak. Paling banyak 8 dari 300 penulisan ulang setia ikut ditolak. Bila belum tercapai, angka yang sebenarnya ditulis di dokumentasi dan fitur diberi label "percobaan".
- Alur di layar lulus uji peramban: tidak ada permintaan jaringan, satu Urungkan mengembalikan teks, "Dari sumber lain" tidak pernah menghasilkan permintaan.
- Belum ada penilaian manusia. Sampai ada dua penilai dan satu pemutus, label "percobaan" tetap terpasang.
