# Rancangan add-in LibreOffice dan Word (draf 13, keadaan versi 0.6.3, 1 Januari 2027, sesudah add-in Word dibuat; perbedaan dengan rancangan yang lolos putaran 11 ada di akhir bagian Word)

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

## Word untuk Windows (dibuat di versi 0.6.0, belum pernah dijalankan di Word asli)

1. **Pembungkus.** Mengikuti add-in COM Berumus: C#, tab "Runtut" di pita, panel WebView2 di kanan, satu panel per jendela dokumen, terpasang per pengguna tanpa hak admin. Data WebView2 di `%LOCALAPPDATA%\Runtut\webview`, mode InPrivate, pemuat dipanggil dengan jalur mutlak. Jika runtime WebView2 tidak ada, panel mengatakannya dan memberi tautan Microsoft.
2. **Pembagian kerja.** Mesin berjalan di web worker panel. C# hanya membaca dan mengubah dokumen. Panel memegang daftar saran; C# memegang peta posisi tiap paragraf. Halaman panel adalah berkas tersendiri (`word/panel.html`) yang memakai `src/worker.js` dan gaya yang sama, tanpa penyunting, buka berkas, atau penyimpanan naskah. Lebar 350 piksel, zoom 200%, kontras tinggi.
3. **CSP lengkap:** `default-src 'none'; script-src 'self' 'wasm-unsafe-eval' blob:; worker-src blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' data: blob:; img-src data:; font-src data:; form-action 'none'; base-uri 'none'`. Halaman dilayani lewat `SetVirtualHostNameToFolderMapping` (`DenyCors`); `WebResourceRequested` menolak alamat lain; navigasi, jendela baru, unduhan, izin, DevTools, dan menu konteks dimatikan.
4. **Jembatan.** Pesan JSON lewat `PostWebMessageAsJson`, hanya dari asal host virtual itu, tiap pesan diperiksa jenis dan ukurannya. `AddHostObjectToScript` tidak dipakai.

   | Arah | Pesan | Isi |
   |---|---|---|
   | panel → C# | `siap` | panel sudah mendengarkan; sebelum ini C# tidak mengirim apa pun |
   | C# → panel | `setelan` | isi `setelan.json` tanpa kamus; juga sesudah setiap perubahan, ke semua panel |
   | C# → panel | `kamus` | bagian ke-n dari m, paling banyak 1.000 kata; hanya saat panel siap |
   | C# → panel | `kataBerubah` | satu kata, ditambah atau dihapus; ke semua panel |
   | C# → panel | `keadaan` | keadaan dokumen (tabel di bawah), jumlah paragraf yang berubah sejak pemeriksaan |
   | panel → C# | `periksa` | nomor permintaan; dijawab `mulai` dengan nomor itu dan run |
   | panel → C# | `batal` | run |
   | panel → C# | `keWord` | pindahkan fokus ke jendela dokumen |
   | panel → C# | `bacaUlang` | permintaan, run, id paragraf; dijawab `berubah`, lalu `jawab` |
   | C# → panel | `perintah` | `periksa` atau `fokus` (dari pita atau tombol pintas); panel menjawab dengan `periksa` miliknya sendiri |
   | C# → panel | `mulai` | permintaan, run, jumlah paragraf, ragam ejaan yang dipakai |
   | C# → panel | `paragraf` | run, id, id sebelumnya, hash, teks bersih, jenis (isi, tabel, catatan), ragam |
   | C# → panel | `selesai` | run, lengkap atau dibatalkan, ragam terbanyak, jumlah yang dilewati per alasan |
   | C# → panel | `berubah` | run, id, hash baru, teks baru, atau hilang; `baru` untuk paragraf tambahan dengan id sebelumnya |
   | panel → C# | `pilih` | permintaan, run, id, hash, awal, akhir |
   | panel → C# | `ganti` | permintaan, waktu kirim (milidetik sejak 1970), run, id, hash, awal, akhir (satuan UTF-16 dalam teks bersih), teks lama, teks baru |
   | panel → C# | `tandaiInggris` | permintaan, ragam, lingkup (pilihan atau seluruh dokumen) |
   | panel → C# | `tambahKata`, `hapusKata`, `abaikanAturan`, `pulihkanAturan`, `ubahSetelan` | permintaan, satu perubahan |
   | C# → panel | `jawab` | permintaan, berhasil, atau kode alasan |

   **Nomor run** diberikan oleh C#; `siap` membuat semua run sebelumnya tidak berlaku. `batal` dijawab dengan `selesai` bertanda dibatalkan: panel menulis "Berhenti sesudah 120 dari 640 paragraf" dan pemeriksaan tingkat dokumen tidak dijalankan. Pesan paling besar 64 KB, kata kamus 2 sampai 60 huruf, kamus paling banyak 20.000 kata. Kata ke-20.001 ditolak dengan alasan `kamus-penuh`.

   **Ragam ejaan**: pilihan penulis di panel didahulukan. Tanpa pilihan, C# mula-mula membaca `LanguageID` saja (paling banyak 200 paragraf; untuk paragraf campuran, bahasa terbanyak dari potongannya) dan mengirim ragamnya di `mulai`. Bila ragam terbanyak di `selesai` berbeda, panel menawarkan "Periksa lagi dengan ejaan British", tidak berganti sendiri.

   | Kode alasan | Teks di panel |
   |---|---|
   | `berubah` | Bagian ini sudah berubah. Paragrafnya diperiksa lagi. |
   | `revisi` | Terima atau tolak perubahan terlacak di sini dahulu. |
   | `field` | Bagian ini memuat sitasi atau rumus. Ubah sendiri di Word. |
   | `terkunci` | Bagian ini dikunci di Word. Buka kuncinya dahulu (tab Developer). |
   | `hanya-baca` | Naskah ini tidak bisa diubah dari sini. |
   | `sibuk` | Tutup dialog yang terbuka di Word, lalu coba lagi. |
   | `tanpa-dokumen` | Buka dokumen dahulu. |
   | `terproteksi` | Klik "Enable Editing" di Word dahulu. Runtut tidak membaca naskah di Protected View. |
   | `tidak-tersimpan` | Setelan ini tidak dapat disimpan di komputer ini. |
   | `run-lama` | (tidak ditampilkan) |
   | `terlambat` | Word baru menjawab sekarang. Tidak ada yang diganti. |
   | `tidak-sah` | Saran ini tidak dapat dipasang otomatis. Ubah sendiri di Word. (teks baru memuat karakter kendali, atau pesannya tidak lolos pemeriksaan jenis dan ukuran; pesan tanpa nomor permintaan dibuang) |
   | `gagal` | Word tidak dapat melakukan ini. Tidak ada yang berubah. (hanya sesudah paragrafnya dibaca ulang dan memang sama) |
   | `terlalu-panjang` | Saran ini terlalu panjang untuk diganti otomatis. |
   | `kamus-penuh` | Kamus Anda sudah berisi 20.000 kata. Hapus sebagian dahulu. |

   Mesin yang gagal bukan kode `jawab`, melainkan keadaan panel sendiri: panel mengirim `batal` dan menulis "Pemeriksa berhenti." dengan tombol "Coba lagi"; sesudah tiga kali gagal: "Tutup dan buka lagi panel ini."

   **Kontrol isi**: isi kontrol teks (biasa dan berformat) dibaca seperti teks lain, batasnya dihitung sebagai letak tanpa teks. Kontrol milik Mendeley (dikenali dari tag) dibaca, tetapi tidak diganti. Kontrol tanggal, pilihan, centang, dan gambar menjadi tanda pengganti. Penggantian ditolak bila `LockContents` menyala atau perubahan melewati batas kontrol. Ini berlaku di atas aturan umum di nomor 6.

   **Teks tersembunyi**: diperlakukan seperti teks yang dihapus, dan disebut dalam jumlah yang dilewati. `TextRetrievalMode` disetel tegas pada salinan `Range`; tiap potongan diperiksa bahwa teks pada letak itu sama, bila tidak, potongan dipecah atau paragrafnya dilewati dan dihitung.

   **Jawaban selalu ada.** Setiap pesan bernomor permintaan dijawab tepat satu kali: `periksa` dengan `mulai`, atau dengan `jawab` dan kode alasan (`tanpa-dokumen`, `terproteksi`, `sibuk`); pesan lain dengan `jawab`. `ganti` atau `pilih` dengan run lama dijawab `run-lama`; panel tidak menampilkannya, hanya melepas tombolnya. `berubah` selalu dikirim sebelum `jawab`, sehingga panel sudah memegang teks baru ketika tombolnya dilepas. Run yang dibatalkan tetap berlaku untuk `ganti` dan `pilih` sampai `mulai` berikutnya. Batas waktu berbeda per pesan:

   | Pesan | Sesudah 10 detik tanpa jawaban |
   |---|---|
   | `ganti` | Panel menulis "Word belum menjawab. Memeriksa paragrafnya …" dan mengirim `bacaUlang`. Jawabannya `berubah` (juga bila teksnya sama), lalu `jawab`. Panel membandingkan teks itu dengan teks yang diharapkan: sama dengan hasil penggantian = selesai; sama dengan teks lama = `gagal`; selain itu = `berubah`, tanpa menyebut penggantiannya berhasil. |
   | `pilih` | Tombolnya dilepas. Tidak ada pernyataan tentang isi dokumen. |
   | `periksa` | "Word belum menjawab." dengan tombol "Coba lagi". `mulai` yang terlambat dari permintaan lama dijawab `batal`. |
   | `bacaUlang` | "Word tidak menjawab. Lihat naskahnya sebelum mencoba lagi." |
   | `tandaiInggris` | Batasnya 60 detik, dengan tulisan "Masih menandai …"; sesudah itu seperti `periksa`. |
   | setelan, kamus, aturan | Panel memakai nilai lama sampai `setelan` atau `kataBerubah` berikutnya datang. |

   `ganti` membawa waktu kirim (jam komputer yang sama). C# membandingkannya dengan jamnya sendiri tepat sebelum mengganti; bila sudah lebih dari 10 detik, tidak ada yang diganti dan jawabannya `terlambat`. `jawab` yang datang terlambat hanya memperbarui keadaan panel. `mulai` yang terlambat diterima bila penulis belum menekan "Coba lagi"; setiap `mulai` yang diterima mengosongkan daftar saran lama.

   Isi `setelan` dan `ubahSetelan`:

   | Kunci | Nilai | Bawaan |
   |---|---|---|
   | `bidang` | salah satu kunci `src/fields.js` | `general` |
   | `ragam` | kosong (ikut bahasa dokumen), `us`, `gb` | kosong; dokumen tanpa ragam yang dikenal dianggap `us` |
   | `bahasaPanel` | `id`, `en` | bahasa tampilan Word |
   | `aturanDiabaikan` | daftar nama aturan, paling banyak 200 | kosong |
   | `versi` | 1 | 1 |

   Kamus disimpan di berkas yang sama tetapi dikirim terpisah. Mengubah `bidang` atau `ragam` menandai daftar saran "Belum diperiksa" dan memulai pemeriksaan baru. Mesin selalu dipanggil dengan `latex: false`.

   Pesan `paragraf`, `selesai`, dan `berubah` dengan run lama dibuang oleh panel. Perubahan setelan dikirim satu per satu, jadi dua jendela tidak saling menimpa.

   | Keadaan | Teks di panel | Tombol |
   |---|---|---|
   | tidak ada dokumen | Buka dokumen dahulu. | |
   | Protected View | Word membuka berkas ini dalam Tampilan Terproteksi. Klik "Enable Editing" di Word, lalu periksa lagi. | Periksa lagi |
   | hanya baca, terkunci, atau ditandai final | Naskah bisa diperiksa, tetapi tidak bisa diubah dari sini. | Pilih tetap ada, Ganti mati |
   | Word sedang menampilkan dialog | Tutup dialog yang terbuka di Word. (setelah dicoba ulang selama 2 detik) | Coba lagi |

   C# menolak `ganti` bila hash tidak cocok atau posisi di luar paragraf (`berubah`), teks lama tidak sama dengan isi dokumen, teks baru lebih dari 300 karakter atau memuat karakter kendali. Jadi panel yang keliru tidak dapat merusak dokumen.
5. **Bahasa.** Ragam diambil dari bahasa pemeriksaan paragraf terbanyak (`LanguageID`), dan dapat diganti di panel. Paragraf yang tidak bertanda bahasa Inggris **tetap diperiksa** bila mesin mengenali isinya sebagai bahasa Inggris; yang dikenali sebagai bahasa lain dilewati dan dihitung. Tombol "Tandai sebagai bahasa Inggris" mengubah tanda bahasa pilihan atau seluruh dokumen dalam satu langkah Urungkan, setelah bertanya.
6. **Peta posisi.** Untuk tiap paragraf, C# membangun potongan teks beserta letaknya **relatif terhadap awal paragraf**. Untuk tiap paragraf C# memegang satu objek `Range`, yang ikut bergeser ketika dokumen disunting; letak mutlak dihitung saat dipakai. Bila `Range` kosong, terbelah, atau hash-nya berbeda, paragraf dicari lewat hash di sekitarnya; bila tidak ditemukan, statusnya "berubah, belum diperiksa". Beban memegang ribuan `Range` diukur pada langkah (b); bila lebih dari 1 detik untuk 2.000 paragraf, dipakai penanda per bagian. Persamaan, gambar, field, kontrol isi, dan tanda catatan menjadi satu tanda pengganti dengan posisinya sendiri: field yang tampak sebagai angka dibaca "1", sitasi (Zotero, Mendeley, EndNote) dibaca hasil teksnya, sisanya U+FFFC. Yang diperiksa: isi utama, tabel, catatan kaki, catatan akhir. Kotak teks, kepala halaman, dan teks terhapus dilewati dan disebutkan.
7. **Track Changes.** Teks terhapus dibaca dari `Range.Revisions` dan dikeluarkan dari peta. Bila paragraf memuat lebih dari 200 revisi, paragraf dilewati dan dihitung.
8. **Membaca tanpa membekukan.** Paragraf dibaca bertahap dari penghitung waktu di utas antarmuka: paling lama 40 milidetik tiap putaran, lalu Word diberi giliran. Bila dokumen berubah di tengah pembacaan (jumlah paragraf atau `Range.End` berbeda), paragraf yang tersisa dicocokkan ulang lewat hash. "Memeriksa 120 dari 640 paragraf", dengan Batal.
9. **Mengganti.** Sebelum mengganti, paragraf dibaca ulang; hash harus sama. Hanya huruf yang berbeda yang diganti, dalam satu `UndoRecord`, jadi miring dan tebal tetap dan Track Changes dihormati. **Sesudahnya** C# membaca ulang paragraf itu, menghitung hash baru, dan mengirim `berubah`; panel menggeser posisi saran lain dan memeriksa ulang paragraf itu, sehingga saran kedua di paragraf yang sama tetap dapat dipakai. Alasan penolakan mengikuti tabel kode di nomor 4. `revisi` hanya dipakai bila di dalam huruf yang akan diganti ada potongan terhapus, potongan yang dipindah, atau batas sebuah revisi; seluruhnya di dalam satu sisipan terlacak boleh diganti.
10. **Pemeriksaan tingkat dokumen** (singkatan, keseragaman ejaan, sitasi terhadap daftar pustaka, melewati daftar pustaka) sama dengan LibreOffice. Fungsi `tidy`, `reference`, `back`, dan `DO.doc` dipindahkan dari `libreoffice/mesin.mjs` ke `src/dokumen.js` dan dipakai keduanya. Berjalan otomatis sesudah semua paragraf selesai dan diulang 2 detik sesudah penggantian terakhir. Pemeriksaan mendalam dan "Susun ulang" tidak termasuk versi Word pertama; keduanya ada di halaman luring.
11. **Setelan dan kamus** disimpan C# di `%LOCALAPPDATA%\Runtut\setelan.json` (ditulis ke berkas sementara lalu diganti; isi rusak kembali ke bawaan). Naskah tidak pernah ditulis. Pilihan "Abaikan" untuk satu tempat berlaku sampai panel ditutup; "Abaikan aturan ini" disimpan.
12. **Keadaan selalu terlihat.** "Belum diperiksa"; "Diperiksa 14.32, 212 paragraf"; "3 paragraf berubah, belum diperiksa". Pemicunya tombol, dan perubahan `bidang` atau `ragam` di panel itu sendiri; panel lain hanya menandai "Belum diperiksa". Jumlah perubahan dihitung saat panel mendapat fokus: mula-mula jumlah paragraf dan akhir dokumen, lalu hash dalam putaran 40 milidetik.
13. Ejaan biasa dilipat menjadi "Ejaan (n), sudah ditandai Word". Pemeriksa bawaan Word tidak dimatikan.
14. Worker yang diam lebih dari 25 detik dijalankan ulang, dan paragraf penyebabnya dilewati. Paragraf di atas 10.000 karakter dilewati.
15. **Papan tik dan pembaca layar.** Tombol pita "Periksa" (punya KeyTip) membuka panel dan memindahkan fokus ke sana. Tab berpindah antarsaran; Enter pada saran memilih katanya di Word dan fokus tetap di panel; Enter sekali lagi atau Esc berpindah ke Word. Sesudah `ganti`, fokus ke saran berikutnya. Satu baris `role=status` untuk kemajuan (paling sering tiap 5 detik), penolakan, dan jumlah saran. Bahasa panel mengikuti `setelan.json` (bawaan: bahasa tampilan Word, Indonesia atau Inggris); semua teks pada tabel di atas disimpan dalam dua bahasa di satu berkas.
16. **Urutan kerja:** (a) `src/dokumen.js`; (b) peta posisi dan penggantian di C# dengan pengganti Word, diuji pada field, tabel, catatan kaki, dan Track Changes; (c) panel dengan jembatan tiruan, diuji di peramban; (d) penggabungan dan pemasang di GitHub Actions Windows; (e) uji akhir di Word asli milik Syahrul, termasuk sitasi Zotero.

### Yang berbeda dari rancangan

- **Pekerja.** Panel memakai `word/pekerja.js`, bukan `src/worker.js`: mesinnya sama, tetapi tanpa model bahasa, sehingga pemasangnya 8 MB.
- **Field** dibaca sebagai teks hasilnya ("Table 3", "(Smith, 2020)"), bukan sebagai "1", dan tidak pernah diganti. Yang hasilnya kosong atau sangat panjang dilewati.
- **Paragraf yang dibelah.** Bagian pertamanya tetap dikenali. Sisanya dihitung sebagai paragraf yang berubah, bukan dikirim sebagai paragraf `baru`.
- **Word yang sedang menampilkan dialog** langsung dilaporkan dengan tombol untuk mencoba lagi, tanpa percobaan ulang 2 detik.
- **Naskah yang hanya baca** berarti dilindungi atau ditandai final. Berkas yang dibuka sebagai salinan baca tetap dapat diubah, seperti di Word.
- **Saran gaya** disembunyikan sampai dipilih di Setelan panel, seperti di LibreOffice; pilihan itu berlaku sampai panel ditutup.
- `keWord` dan `kataBerubah` juga dijawab atau dikirim seperti tabel di atas; pesan `paragraf` memuat nomor urut (`ke`), dan `berubah` dapat memuat alasan `dilewati`.

**Batas yang diterima:** hanya 50 field pertama yang terdiri atas beberapa paragraf (daftar isi, daftar pustaka) yang dikunci seluruhnya; naskah biasa memuat satu sampai lima.

**Yang diuji:** `word/test/addin` menjalankan `Naskah.cs`, `Setelan.cs`, dan `Jembatan.cs` yang sebenarnya terhadap pengganti Word, dan `word/test/panel.mjs` menghubungkannya dengan panel di peramban. Pengganti itu ditulis dari dokumentasi Microsoft, jadi yang dibuktikan adalah logikanya, bukan perilaku Word. `.github/workflows/word.yml` menguji pemasang, pendaftaran COM, panel WebView2, dan pencopotan di Windows asli (Intel/AMD dan ARM), juga dengan pengganti Word. **Belum diuji:** Word asli.

## Batas keamanan yang tidak bisa dijanjikan

Program lain yang berjalan sebagai pengguna yang sama dapat mengganti berkas ekstensi. Laporan galat Windows atau WebView2 dapat memuat potongan teks. Pelaporan galat WebView2 ke Microsoft, pemeriksaan reputasi, dan isi otomatis dimatikan sejauh ada pilihannya (nama pilihannya dipastikan di dokumentasi Microsoft saat membangun), dan berkas galat di folder data dihapus saat mulai dan selesai. SHA-256 tiap paket diterbitkan; pemasang belum bertanda tangan digital.

## Yang tidak bisa luring

Tulis ulang dengan Claude; Word untuk Mac dan Word di web (panel add-in di sana harus dimuat dari server web).

## Syarat lulus

Tiap paragraf memberi hasil yang sama dengan mesin yang dipakai halaman untuk paragraf itu, dan pemeriksaan tingkat dokumen memberi temuan yang sama seperti LibreOffice; paragraf biasa dijawab di bawah 100 ms; dokumen 10.000 kata tidak membekukan pengolah kata; proses tampilan panel dimatikan paksa sesudah memeriksa paragraf penanda, lalu paragraf itu tidak ditemukan di `%LOCALAPPDATA%\Runtut`; naskah tidak pernah ditulis ke berkas atau log (diuji dengan mencari kalimat penanda di folder data); mematikan paksa mesin tidak mengganggu pengolah kata; memasang dan mencopot bersih.
