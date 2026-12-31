# Rancangan add-in LibreOffice dan Word (draf 3, 31 Desember 2026, sesudah putaran 2 agen pemeriksa)

Tujuan: penulis memeriksa naskah berbahasa Inggris langsung di Word atau LibreOffice, **tanpa internet**, dengan hasil yang sama seperti halaman web.

## Satu mesin

`src/engine.js` (aturan Runtut + Harper WASM + kamus) tetap satu-satunya mesin. Tidak ada aturan yang ditulis ulang dalam Python atau C#. Yang berbeda hanya pembungkusnya.

| | LibreOffice (Windows, macOS, Linux) | Word untuk Windows |
|---|---|---|
| Pembungkus | ekstensi `.oxt`, Python (sudah ada di LibreOffice) | add-in COM, C#, panel WebView2, dasar dari Berumus |
| Tempat mesin berjalan | proses Node.js kecil yang ikut di dalam ekstensi, satu paket per sistem operasi | di dalam WebView2 (halaman web Runtut yang sama, dari folder pemasangan) |
| Tanda di naskah | garis bawah tata bahasa bawaan LibreOffice, saran lewat klik kanan | tidak ada garis bawah; daftar saran di panel, klik untuk memilih katanya di naskah |
| Penggantian | oleh LibreOffice sendiri, bisa diurungkan | `Range.Text` dalam satu `UndoRecord`, setelah memastikan teksnya masih sama |

## LibreOffice (sudah dibuat, versi 0.3.0)

1. `runtut_lo.py` melaksanakan `XProofreader` untuk delapan ragam bahasa Inggris dan `XLinguServiceEventBroadcaster`, supaya LibreOffice memeriksa ulang begitu mesin siap atau setelan berubah. Tiap panggilan dijawab untuk satu paragraf utuh.
2. Mesin adalah proses Node.js 26 yang ikut di dalam ekstensi, dimulai pada paragraf pertama, satu untuk semua dokumen. Izinnya (`--permission`) hanya membaca foldernya sendiri: menulis berkas, menjalankan program lain, dan membuka jaringan ditolak oleh Node (diuji). Variabel lingkungan tidak diteruskan, dan keluaran galat dibuang.
3. Jawaban ditunggu paling lama 0,4 detik (6 detik selama mesin dimuat, agar dialog F7 tidak melewatkan paragraf pertama); sisanya menyusul lewat pemeriksaan ulang. Mesin yang diam lebih dari 5 detik dihentikan dan dijalankan lagi. Paragraf penyebabnya tidak dicoba lagi. Setelah tiga kegagalan berturut-turut, mesin berhenti dan menu Status mengatakannya. Setelah 15 menit menganggur, proses ditutup agar memori (sekitar 350 MB) kembali.
4. Hasil disimpan di memori dengan sidik (hash) paragraf sebagai kunci, terpisah per dokumen. Teks paragraf yang punya temuan tingkat dokumen ikut disimpan di memori, supaya tandanya bertahan setelah paragraf itu sedikit diubah. Yang ditulis ke disk hanya setelan dan daftar kata yang diketik pengguna.
5. Paragraf di atas 10.000 karakter dilewati dan dihitung di Status.
6. Jangkar catatan kaki dilewati, field dibaca sebagai angka. Teks yang dihapus dengan Track Changes dan teks tersembunyi masih ikut terbaca; Status dan hasil pemeriksaan mengatakannya.
7. Kata tak dikenal hanya ditandai bila LibreOffice tidak punya kamus untuk bahasa itu.
8. Menu Runtut: Periksa seluruh dokumen (singkatan, keseragaman ejaan, sitasi terhadap daftar pustaka; tandanya muncul di naskah), Tandai teks sebagai bahasa Inggris, Status, Setelan. Bila pemeriksa lain sedang dipilih untuk bahasa Inggris, menu menawarkan pergantian.
9. Tidak termasuk: pemeriksaan mendalam dan tulis ulang.
10. Satu paket per sistem, sekitar 50 MB. Yang diuji hanya Linux x64 dengan LibreOffice 24.2; paket Windows dan macOS belum pernah dijalankan.

## Word untuk Windows (rancangan, belum dibuat)

1. **Pembungkus.** Mengikuti add-in COM Berumus: C#, tab "Runtut" di pita, panel WebView2 di kanan, satu panel per jendela dokumen, terpasang per pengguna tanpa hak admin. Data WebView2 di `%LOCALAPPDATA%\Runtut\webview`, mode InPrivate, pemuat dipanggil dengan jalur mutlak. Jika runtime WebView2 tidak ada, panel mengatakannya dan memberi tautan Microsoft.
2. **Pembagian kerja.** Mesin berjalan di web worker panel. C# hanya membaca dan mengubah dokumen. Panel memegang daftar saran; C# memegang peta posisi tiap paragraf. Halaman panel adalah berkas tersendiri (`word/panel.html`) yang memakai `src/worker.js` dan gaya yang sama, tanpa penyunting, buka berkas, atau penyimpanan naskah. Lebar 350 piksel, zoom 200%, kontras tinggi.
3. **CSP lengkap:** `default-src 'none'; script-src 'self' 'wasm-unsafe-eval' blob:; worker-src blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' data: blob:; img-src data:; font-src data:; form-action 'none'; base-uri 'none'`. Halaman dilayani lewat `SetVirtualHostNameToFolderMapping` (`DenyCors`); `WebResourceRequested` menolak alamat lain; navigasi, jendela baru, unduhan, izin, DevTools, dan menu konteks dimatikan.
4. **Jembatan.** Pesan JSON lewat `PostWebMessageAsJson`, hanya dari asal host virtual itu, tiap pesan diperiksa jenis dan ukurannya. `AddHostObjectToScript` tidak dipakai.

   | Arah | Pesan | Isi |
   |---|---|---|
   | C# → panel | `mulai` | run, ragam (us/gb), jumlah paragraf, yang dilewati per alasan |
   | C# → panel | `paragraf` | run, id, hash, teks bersih, jenis (isi, tabel, catatan) |
   | C# → panel | `selesai` | run |
   | C# → panel | `berubah` | id, hash baru, teks baru (sesudah penggantian atau pemeriksaan ulang), atau hilang |
   | C# → panel | `setelan` | isi `setelan.json` |
   | C# → panel | `jawab` | nomor permintaan, berhasil atau alasan gagal |
   | panel → C# | `periksa`, `batal` | run |
   | panel → C# | `pilih` | id, hash, awal, akhir |
   | panel → C# | `ganti` | id, hash, awal, akhir, teks lama, teks baru |
   | panel → C# | `simpanSetelan` | bidang, bahasa penjelasan, gaya, kata, aturan yang diabaikan |
   | panel → C# | `tandaiInggris` | ragam |

   C# menolak `ganti` bila hash tidak cocok, posisi di luar paragraf, teks lama tidak sama dengan isi dokumen, teks baru lebih dari 300 karakter atau memuat karakter kendali. Jadi panel yang keliru tidak dapat merusak dokumen.
5. **Bahasa.** Ragam diambil dari bahasa pemeriksaan paragraf terbanyak (`LanguageID`), dan dapat diganti di panel. Paragraf yang tidak bertanda bahasa Inggris **tetap diperiksa** bila mesin mengenali isinya sebagai bahasa Inggris; yang dikenali sebagai bahasa lain dilewati dan dihitung. Tombol "Tandai sebagai bahasa Inggris" mengubah tanda bahasa pilihan atau seluruh dokumen dalam satu langkah Urungkan, setelah bertanya.
6. **Peta posisi.** Untuk tiap paragraf, C# membangun potongan teks beserta `Range.Start` dan panjangnya. Persamaan, gambar, field, kontrol isi, dan tanda catatan menjadi satu tanda pengganti dengan posisinya sendiri: field yang tampak sebagai angka dibaca "1", sitasi (Zotero, Mendeley, EndNote) dibaca hasil teksnya, sisanya U+FFFC. Yang diperiksa: isi utama, tabel, catatan kaki, catatan akhir. Kotak teks, kepala halaman, dan teks terhapus dilewati dan disebutkan.
7. **Track Changes.** Teks terhapus dibaca dari `Range.Revisions` dan dikeluarkan dari peta. Bila paragraf memuat lebih dari 200 revisi, paragraf dilewati dan dihitung.
8. **Membaca tanpa membekukan.** Paragraf dibaca bertahap dari penghitung waktu di utas antarmuka: paling lama 40 milidetik tiap putaran, lalu Word diberi giliran. Bila dokumen berubah di tengah pembacaan (jumlah paragraf atau `Range.End` berbeda), paragraf yang tersisa dicocokkan ulang lewat hash. "Memeriksa 120 dari 640 paragraf", dengan Batal.
9. **Mengganti.** Sebelum mengganti, paragraf dibaca ulang; hash harus sama. Hanya huruf yang berbeda yang diganti, dalam satu `UndoRecord`, jadi miring dan tebal tetap dan Track Changes dihormati. **Sesudahnya** C# membaca ulang paragraf itu, menghitung hash baru, dan mengirim `berubah`; panel menggeser posisi saran lain dan memeriksa ulang paragraf itu, sehingga saran kedua di paragraf yang sama tetap dapat dipakai. Bila menyentuh field, persamaan, atau revisi: "Bagian ini memuat sitasi atau rumus. Ubah sendiri di naskah."
10. **Pemeriksaan tingkat dokumen** (singkatan, keseragaman ejaan, sitasi terhadap daftar pustaka, melewati daftar pustaka) sama dengan LibreOffice. Fungsi `tidy`, `reference`, `back`, dan `DO.doc` dipindahkan dari `libreoffice/mesin.mjs` ke `src/dokumen.js` dan dipakai keduanya. Berjalan otomatis sesudah semua paragraf selesai dan diulang 2 detik sesudah penggantian terakhir. Pemeriksaan mendalam tidak termasuk.
11. **Setelan dan kamus** disimpan C# di `%LOCALAPPDATA%\Runtut\setelan.json` (ditulis ke berkas sementara lalu diganti; isi rusak kembali ke bawaan). Naskah tidak pernah ditulis. Pilihan "Abaikan" untuk satu tempat berlaku sampai Word ditutup; "Abaikan aturan ini" disimpan.
12. **Keadaan selalu terlihat.** "Belum diperiksa"; "Diperiksa 14.32, 212 paragraf"; "3 paragraf berubah, belum diperiksa". Pemicunya hanya tombol. Jumlah perubahan dihitung saat panel mendapat fokus, bukan pada tiap ketikan.
13. Ejaan biasa dilipat menjadi "Ejaan (n), sudah ditandai Word". Pemeriksa bawaan Word tidak dimatikan.
14. Worker yang diam lebih dari 25 detik dijalankan ulang, dan paragraf penyebabnya dilewati. Paragraf di atas 10.000 karakter dilewati.
15. **Urutan kerja:** (a) `src/dokumen.js`; (b) peta posisi dan penggantian di C# dengan pengganti Word, diuji pada field, tabel, catatan kaki, dan Track Changes; (c) panel dengan jembatan tiruan, diuji di peramban; (d) penggabungan dan pemasang di GitHub Actions Windows; (e) uji akhir di Word asli milik Syahrul, termasuk sitasi Zotero.

## Batas keamanan yang tidak bisa dijanjikan

Program lain yang berjalan sebagai pengguna yang sama dapat mengganti berkas ekstensi. Laporan galat Windows atau WebView2 dapat memuat potongan teks. SHA-256 tiap paket diterbitkan; pemasang belum bertanda tangan digital.

## Yang tidak bisa luring

Tulis ulang dengan Claude; Word untuk Mac dan Word di web (panel add-in di sana harus dimuat dari server web).

## Syarat lulus

Tiap paragraf memberi hasil yang sama dengan mesin yang dipakai halaman untuk paragraf itu, dan pemeriksaan tingkat dokumen memberi temuan yang sama seperti LibreOffice; paragraf biasa dijawab di bawah 100 ms; dokumen 10.000 kata tidak membekukan pengolah kata; naskah tidak pernah ditulis ke berkas atau log (diuji dengan mencari kalimat penanda di folder data); mematikan paksa mesin tidak mengganggu pengolah kata; memasang dan mencopot bersih.
