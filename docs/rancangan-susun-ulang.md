# Rancangan "Susun ulang" di Runtut (draf 2, 31 Desember 2026, sesudah putaran 3 agen pemeriksa, belum dibuat)

Dasar: rancangan parafrase v4.2 dan keputusan pemilik: untuk ChatGPT, Gemini, DeepSeek, Claude, Copilot, dan layanan lain dipakai **salin-tempel saja**. Runtut tetap luring: tanpa masuk akun, kunci API, atau panggilan jaringan. Hanya naskah bahasa Inggris. Tahap pertama hanya di halaman luring.

Tujuan: penulis menyusun ulang tulisannya sendiri tanpa mengubah klaim. Runtut tidak pernah menyebut hasilnya "aman", "lolos", "sama maknanya", atau "bebas plagiat". Ia menandai perubahan yang dikenalinya dan mengatakan apa yang tidak dapat dikenalinya.

## 1. Alur di layar (tab "Susun ulang")

**Langkah 1, pilih bagian.** Penulis menyorot bagian atau menaruh kursor di satu paragraf, lalu menekan "Susun ulang bagian ini". Bagian itu dibekukan: teks, letak, dan kuncinya disimpan sebagai satu *permintaan*. Batas: 15 sampai 3.000 karakter, satu paragraf, bukan daftar pustaka. Bila di luar batas, alasannya ditulis.

**Langkah 2, asal teks**, tanpa pilihan bawaan, ditanyakan untuk tiap permintaan:

| Pilihan | Keterangan di layar | Yang tersedia |
|---|---|---|
| Draf saya untuk naskah ini | Kalimatnya saya (atau rekan penulis) susun sendiri dan belum terbit, termasuk ringkasan sumber yang diberi sitasi | tulis ulang sendiri; bantuan AI |
| Tulisan saya yang sudah terbit atau sedang ditelaah di tempat lain | Termasuk skripsi, prosiding, dan laporan | tidak ada bantuan AI; saran: sitasi karya itu, beri tahu editor, periksa perjanjian hak cipta |
| Dari sumber lain | Kalimatnya disalin, diterjemahkan, atau hanya diubah sedikit dari tulisan orang lain, atau dibuat AI | tidak ada bantuan AI; saran: kutip dengan tanda petik, atau pahami lalu tulis dengan kata sendiri, dan tetap beri sitasi |

**Langkah 3a, "Saya tulis ulang sendiri"** (hanya pilihan pertama): kotak berisi salinan bagian itu. Perbandingan hanya **menyoroti**, tidak menolak, karena penulis berhak memperbaiki angka atau klaimnya sendiri.

**Langkah 3b, "Minta bantuan AI pilihan saya"** (hanya pilihan pertama): tujuan "Lebih jelas" (bawaan) atau "Lebih ringkas". Sebelum tombol Salin:

> Periksa dulu apakah jurnal dan rekan penulis Anda mengizinkan bantuan AI.
> Teks ini keluar dari komputer Anda ketika Anda menempelkannya di layanan AI. Angka, sitasi, dan kutipan sudah diganti kode seperti ⟦K7-N2⟧; Runtut mengembalikannya nanti. Nama orang, tempat, lembaga, dan temuan Anda tetap terbaca. Layanan itu dapat menyimpan teks ini atau memakainya untuk melatih model. Jangan pakai untuk naskah rahasia, naskah orang lain yang Anda telaah, atau data partisipan.

Kotak instruksi dapat disunting; paragraf berkode di bawahnya hanya dapat dibaca. Yang disalin persis sama dengan yang tampak. Setelah "Salin", bagian aslinya tetap terlihat di atas kotak tempel dan tertulis: "Jangan tutup halaman ini sebelum jawabannya ditempel. Kodenya hanya bisa dipulihkan di sini." Bila "Simpan naskah di peramban ini" aktif, permintaan yang terbuka ikut disimpan dan dihapus setelah dipakai atau dibatalkan.

**Langkah 4, tempel jawaban**, lalu "Periksa". Kotaknya tetap dapat disunting dan diperiksa lagi.

**Langkah 5, hasil.** Beda kata ditampilkan dengan tandanya. "Pakai di naskah" mengganti bagian itu sebagai satu langkah Urungkan. Runtut mencari bagian asli di tempat semula; bila tidak persis sama lagi, tombol mati dan tertulis "Bagian ini sudah berubah di naskah. Salin hasilnya sendiri atau mulai lagi."

Keadaan: belum memilih; memilih asal; menyusun; menunggu jawaban; ditolak; perlu dibaca; siap; sudah dipakai; bagian berubah. Permintaan yang menunggu ikut ditanyakan ketika halaman akan ditutup. Paling banyak satu permintaan terbuka; memulai yang baru menawarkan "Batalkan yang lama".

Tidak ada pemrosesan massal, "terima semua", skor kemiripan, skor AI, atau tujuan "lebih berbeda"/"humanize".

## 2. Kunci (`src/lock.js`)

`lock(teks, kode) → { teks, nilai }` dan `unlock`. **Kode permintaan** (satu huruf dan satu angka, berbeda untuk setiap permintaan dalam satu sesi, tidak pernah dipakai ulang) ada di setiap penanda: ⟦K7-N2⟧. Jawaban untuk bagian lain karena itu selalu dikenali dan ditolak.

| Jenis | Huruf | Isi |
|---|---|---|
| sitasi dalam kurung | C | (Smith, 2020; Lee et al., 2021), [3–5], \cite{…}, [@kunci] |
| sitasi naratif | A | "Smith (2020)", "Lee et al. (2021)"; di permintaan disebut tunggal atau jamak, karena menjadi subjek kalimat |
| angka | N | angka beserta satuan, tanda, dan pembanding: "p < 0.05", "12.5%", "−0.42", "5 mg", "n = 40", rentang. Bilangan dengan huruf ("two", "twelve") tidak dikunci, tetapi dibandingkan |
| rumus | F | $…$, \[…\], perintah LaTeX, [MATH] |
| kutipan | Q | teks di dalam "…", “…”, ‘…’, '…', «…» yang lebih dari dua kata |
| lain | L | URL, DOI, "Table 2", "Figure 1a", "Equation (3)" |

- Teks penulis yang bentuknya mirip penanda, dalam bentuk apa pun yang diterima bagian 4 ([[N2]], 【C1】, ⟦ N2 ⟧), dikunci lebih dahulu sebagai L.
- Sifat wajib: `unlock(baca(lock(t).teks)) === t`, dengan `baca` = pencocokan longgar bagian 4.
- Istilah dan singkatan tidak diganti; dicantumkan di permintaan sebagai "keep exactly" dan diperiksa sesudahnya.

## 3. Permintaan yang disalin

Bahasa Inggris, pendek, sama untuk semua layanan: tugas (sunting satu paragraf karya ilmiah, bidang, ragam ejaan, tujuan); larangan (jangan menambah fakta, sumber, atau klaim; jangan mengubah tingkat kepastian; setiap kode harus ada tepat sekali dan tetap di samping kata yang diterangkannya); arti huruf kode; istilah tetap; bentuk jawaban: hanya paragraf hasil, di antara baris `BEGIN K7` dan `END K7`, masing-masing pada baris sendiri dengan baris kosong di sekitarnya. Lalu paragrafnya, dengan pembatas `TEXT K7`. Teks naskah disebut sebagai data. Judul, nama berkas, dan paragraf tetangga tidak ikut.

## 4. Menerima tempelan dari AI

1. Teks permintaan yang ikut tertempel dibuang lebih dahulu. Lalu diambil pasangan lengkap `BEGIN K7` … `END K7` **terakhir**. Hanya ada `BEGIN`: ambil semua sesudahnya. Tidak ada keduanya: seluruh tempelan, dikurangi pagar kode, tanda tebal `**`, baris pembuka yang berakhir ":", dan penutup seperti "Let me know …". Yang dibuang ditampilkan ("Tidak dipakai: …"). Dua pasangan yang isinya berbeda, setelah permintaan dibuang: pakai yang terakhir dan katakan.
2. Tempelan sama dengan permintaan: "Ini permintaannya, bukan jawabannya."
3. Kurung penanda dicocokkan longgar (⟦K7-N1⟧, [[K7-N1]], [K7-N1], 【K7-N1】, K7-N1); kode, huruf, dan nomornya harus tepat. Kode permintaan lain: "Ini jawaban untuk bagian lain, yang diawali '…'."
4. Penanda hilang tetapi **semua** nilai yang hilang ada di teks tepat satu kali sebagai satuan utuh dan urutannya sama: dipasang kembali.
5. **Ditolak:** penanda hilang, berganda, atau tidak dikenal; angka atau sitasi baru; kutipan berubah; istilah tetap hilang; negasi bertambah, berkurang, atau pindah ke klausa lain; kepastian naik; pengecualian tanpa padanan; kata jumlah berubah (all/every, most, many, some, few, only, at least, at most, bilangan dengan huruf); kata di samping angka berubah kelasnya ({by} / {to} / {from} / {at least} / {more than, over} / {at most, up to} / {less than, below} / {about, approximately}); tambahan "significant(ly)", "strongly", "clearly", "always"; penanda C yang menjadi subjek atau mengikuti "as/by/from/in/to"; lebih dari satu paragraf.
6. **Urutan penanda** boleh berubah. Untuk tiap penanda dibandingkan tiga kata isi terdekat dengan naskah asal: tetangganya masih sama = disorot sebagai "dipindah"; dua penanda bertukar tetangga = ditolak.
7. **Disorot** (dapat dipakai setelah penulis menandai "Sudah saya baca"): kepastian turun, arah, kelompok, verba pelaporan, "such as" menjadi "namely", keterangan yang hilang, nama baru, panjang berubah lebih dari 40%, dan setiap bagian dengan dua sitasi atau lebih: "Periksa apakah tiap sitasi masih mendukung pernyataan yang sama."
8. Sesudah dipulihkan, hasil akhir dibandingkan dengan naskah asal sekali lagi dan diperiksa oleh mesin Runtut biasa.
9. Tidak ada yang ditandai: "Runtut tidak menemukan perubahan pada angka, sitasi, kutipan, istilah, negasi, kata jumlah, dan kepastian yang dikenalinya. Peran yang tertukar dan makna yang bergeser halus tidak dapat dikenali. Baca sendiri sebelum memakainya."

Padanan yang tidak dihitung sebagai perubahan: "unless" = "except when" = "if … not"; "do not" = "does not" = "fail to"; "insignificant" = "not significant"; "no X" = "not any X" = "did not … X"; "not until" = "only after"; "two" = "both"; "not only … but also" bukan negasi; bilangan di dalam kata majemuk (two-way, one-third) tidak dihitung.

**Pesan penolakan selalu menyebut tempatnya dan langkah berikutnya**, misalnya:
- "Jawaban AI menghilangkan 12.5% (kode ⟦K7-N2⟧)." → tombol "Salin permintaan perbaikan" (menyebut kode yang hilang, tanpa teks naskah baru) dan "Tulis sendiri".
- "AI menulis 'causes', padahal naskah Anda 'is associated with'. Klaimnya menjadi lebih kuat." → sunting jawabannya di kotak, lalu "Periksa lagi".

## 5. Pernyataan penggunaan AI

Saat "Pakai di naskah", Runtut menanyakan layanan dan versi modelnya (diingat untuk permintaan berikutnya). Yang dicatat bersama naskah: layanan, versi, tanggal, tujuan, dan judul bagian; tidak ada teks. Catatan ikut Urungkan. Tab Ringkasan menyusun draf pernyataan dari catatan itu, dapat dikoreksi penulis (termasuk pemakaian di luar Runtut), dan mengatakan: letak pernyataan berbeda per jurnal (metode, ucapan terima kasih, atau surat pengantar); AI tidak pernah dicantumkan sebagai penulis. Berkas berisi permintaan, jawaban, dan hasil akhir hanya dibuat bila penulis menekan "Simpan catatan untuk jurnal".

## 6. Keamanan

Tempelan adalah teks asing: hanya ditampilkan sebagai teks, dibatasi 20.000 karakter; karakter tersembunyi dan arah tulisan dibuang dan disebutkan. Pembandingan berjalan di web worker dengan batas 5 detik. Semua pola dibatasi panjangnya (pola alamat surel dan nama di `web/guard.js` diperbaiki dahulu) dan diuji pada masukan 20.000 karakter yang berulang. CSP tetap melarang semua sambungan. Tidak ada tautan ke layanan AI.

## 7. Syarat lulus tahap ini

- `unlock(baca(lock(t).teks)) === t` pada 1.000 paragraf acak dan semua naskah uji, termasuk yang memuat bentuk mirip penanda.
- Jawaban untuk permintaan lain ditolak pada semua kasus uji.
- Tiap kelas tertutup di bagian 4.5: sedikitnya 300 perubahan buatan dari kalimat yang tidak dipakai menyusun aturan. Angka yang tidak tertangkap dan penulisan ulang setia yang ikut ditolak diukur dan **ditulis apa adanya** di dokumentasi; sasaran 0 dari 300 dan paling banyak 8 dari 300. Bila tidak tercapai, kelas itu tidak disebut dalam pesan 4.9.
- Uji peramban: tidak ada permintaan jaringan; satu Urungkan mengembalikan teks; pilihan kedua dan ketiga di langkah 2 tidak pernah menghasilkan permintaan; memuat ulang halaman saat menunggu.
- Label "percobaan" tetap terpasang sampai ada penilaian dua orang penilai dan satu pemutus.
