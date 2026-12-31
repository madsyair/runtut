# Rancangan add-in LibreOffice dan Word (draf 2, 31 Desember 2026, setelah ditinjau tiga agen pemeriksa)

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
3. Jawaban ditunggu paling lama 0,4 detik; sisanya menyusul lewat pemeriksaan ulang. Mesin yang diam lebih dari 5 detik dihentikan dan dijalankan lagi. Paragraf penyebabnya tidak dicoba lagi. Setelah tiga kegagalan berturut-turut, mesin berhenti dan menu Status mengatakannya. Setelah 15 menit menganggur, proses ditutup agar memori (sekitar 350 MB) kembali.
4. Hasil disimpan di memori dengan sidik (hash) paragraf sebagai kunci, bukan teksnya. Yang ditulis ke disk hanya setelan dan daftar kata yang diketik pengguna.
5. Paragraf di atas 10.000 karakter dilewati dan dihitung di Status.
6. Jangkar catatan kaki dilewati, field dibaca sebagai angka. Teks yang dihapus dengan Track Changes dan teks tersembunyi masih ikut terbaca (keterbatasan versi ini).
7. Kata tak dikenal hanya ditandai bila LibreOffice tidak punya kamus untuk bahasa itu.
8. Menu Runtut: Periksa seluruh dokumen (singkatan, keseragaman ejaan, sitasi terhadap daftar pustaka; tandanya muncul di naskah), Tandai teks sebagai bahasa Inggris, Status, Setelan. Bila pemeriksa lain sedang dipilih untuk bahasa Inggris, menu menawarkan pergantian.
9. Tidak termasuk: pemeriksaan mendalam dan tulis ulang.
10. Satu paket per sistem, sekitar 50 MB. Yang diuji hanya Linux x64 dengan LibreOffice 24.2; paket Windows dan macOS belum pernah dijalankan.

## Word untuk Windows (rancangan, belum dibuat)

1. Pembungkus dan pemasang mengikuti add-in COM Berumus: C#, tab "Runtut" di pita, panel WebView2 di kanan, terpasang per pengguna tanpa hak admin. Folder data WebView2 di `%LOCALAPPDATA%\Runtut`, mode InPrivate, pemuat WebView2 dipanggil dengan jalur mutlak. Jika runtime WebView2 tidak ada, panel mengatakannya dan memberi tautan Microsoft.
2. **Mode panel.** Halaman yang sama dimuat dari folder pemasangan lewat `SetVirtualHostNameToFolderMapping` (`DenyCors`) dengan `?panel=word`. Penyunting, contoh naskah, buka berkas, tulis ulang, urungkan, dan penyimpanan naskah tidak ada di mode ini. Yang ada hanya tombol periksa, saringan, daftar saran, dan setelan, dirancang untuk lebar 350 piksel, zoom 200%, dan kontras tinggi.
3. **Tanpa jaringan.** CSP `default-src 'none'` dengan izin hanya untuk host virtual, `blob:`, dan `data:`; `WebResourceRequested` menolak alamat lain; navigasi, jendela baru, unduhan, permintaan izin, DevTools, dan menu konteks dimatikan. Lalu lintas milik WebView2 sendiri (SmartScreen, pembaruan) dimatikan sejauh ada pilihannya, dan sisanya disebutkan di dokumentasi.
4. **Jembatan.** Pesan hanya diterima dari asal host virtual itu. Dari panel ke C# hanya ada: `periksa`, `pilih {id}`, `ganti {id, saran}`, `abaikan {id}`. C# menyimpan daftar saran, jadi panel tidak pernah mengirim posisi atau teks bebas. `AddHostObjectToScript` tidak dipakai.
5. **Peta posisi.** Untuk tiap paragraf, C# membangun potongan teks beserta posisi dokumennya (`Range.Start` tiap potongan). Persamaan, gambar, field, kontrol isi, dan tanda catatan menjadi satu tanda pengganti dengan posisinya sendiri. Yang diperiksa: isi utama, tabel, catatan kaki, dan catatan akhir. Yang dilewati (kotak teks, kepala halaman, teks bukan bahasa Inggris, teks yang dihapus dengan Track Changes) disebutkan di panel.
6. **Mengganti.** Tiap saran terikat pada nomor paragraf dan hash seluruh paragraf. Sebelum memilih atau mengganti, `Range.Text` dibaca ulang dan harus sama; paragraf yang bergeser dicari lewat hash. Hanya huruf yang berbeda yang diganti, agar miring dan tebal tetap. Jika menyentuh field, persamaan, atau revisi: "Bagian ini memuat sitasi atau rumus. Ubah sendiri di naskah." Tiap penggantian satu `UndoRecord`; Track Changes tetap dihormati.
7. **Keadaan selalu terlihat.** Sebelum pemeriksaan pertama: "Belum diperiksa". Sesudahnya: "Diperiksa 14.32, 212 paragraf" dan, bila ada, "3 paragraf berubah, belum diperiksa". Pemicunya hanya tombol. Pada dokumen panjang: "Memeriksa 120 dari 640 paragraf" dengan Batal.
8. Ejaan biasa dilipat menjadi "Ejaan (n), sudah ditandai Word". Pemeriksa bawaan Word tidak dimatikan.
9. Mesin berjalan di web worker dengan batas waktu dan dijalankan ulang bila macet. Paragraf di atas 10.000 karakter dilewati.
10. Urutan kerja: peta posisi dan penggantian dulu, diuji pada dokumen dengan field, tabel, catatan kaki, dan Track Changes; baru panelnya. Uji otomatis di GitHub Actions memakai pengganti Word. Uji akhir di Word asli milik Syahrul, termasuk sitasi Zotero.

## Batas keamanan yang tidak bisa dijanjikan

Program lain yang berjalan sebagai pengguna yang sama dapat mengganti berkas ekstensi. Laporan galat Windows atau WebView2 dapat memuat potongan teks. SHA-256 tiap paket diterbitkan; pemasang belum bertanda tangan digital.

## Yang tidak bisa luring

Tulis ulang dengan Claude; Word untuk Mac dan Word di web (panel add-in di sana harus dimuat dari server web).

## Syarat lulus

Tiap paragraf memberi hasil yang sama dengan mesin yang dipakai halaman web untuk paragraf itu; paragraf biasa dijawab di bawah 100 ms; dokumen 10.000 kata tidak membekukan pengolah kata; naskah tidak pernah ditulis ke berkas atau log (diuji dengan mencari kalimat penanda di folder data); mematikan paksa mesin tidak mengganggu pengolah kata; memasang dan mencopot bersih.
