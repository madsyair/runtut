# Rancangan "Susun ulang" di Runtut (draf 10, 1 Januari 2027, dibuat di versi 0.5.6, sesudah putaran 10 agen pemeriksa)

Dasar: rancangan parafrase v4.2 dan keputusan pemilik: untuk ChatGPT, Gemini, DeepSeek, Claude, Copilot, dan layanan lain dipakai **salin-tempel saja**. Runtut tetap luring: tanpa masuk akun, kunci API, atau panggilan jaringan. Hanya naskah bahasa Inggris. Tahap pertama hanya di halaman luring.

Tujuan: penulis menyusun ulang tulisannya sendiri tanpa mengubah klaim. Runtut tidak pernah menyebut hasilnya "aman", "lolos", "sama maknanya", atau "bebas plagiat". Ia menandai perubahan yang dikenalinya dan mengatakan apa yang tidak dapat dikenalinya.

## 1. Alur di layar (tab "Susun ulang")

**Langkah 1, pilih bagian.** Penulis menyorot bagian atau menaruh kursor di satu paragraf, lalu menekan "Susun ulang bagian ini". Bagian itu dibekukan: teks, letak, dan kuncinya disimpan sebagai satu *permintaan*. Batas: 15 sampai 3.000 karakter, satu paragraf, bukan daftar pustaka. Bila di luar batas, alasannya ditulis.

**Langkah 2, asal teks**, tanpa pilihan bawaan, ditanyakan untuk tiap permintaan:

| Pilihan | Keterangan di layar | Yang tersedia |
|---|---|---|
| Draf saya untuk naskah ini | Kalimatnya saya (atau rekan penulis) susun sendiri dan belum terbit, termasuk ringkasan sumber yang diberi sitasi. Draf sendiri yang diterjemahkan mesin (DeepL, Google Translate) termasuk di sini; alat penerjemahnya mungkin perlu disebut juga | tulis ulang sendiri; bantuan AI |
| Skripsi, tesis, atau disertasi saya | Juga bila diterjemahkan dari bahasa Indonesia | tulis ulang sendiri; bantuan AI; pengingat: sitasi karya itu, sebutkan di surat pengantar, periksa aturan jurnal |
| Tulisan saya yang sudah terbit atau sedang ditelaah di tempat lain | Artikel, prosiding, bab buku | tidak ada bantuan AI; saran: sitasi karya itu, beri tahu editor, periksa perjanjian hak cipta. Jangan kirim naskah yang sama ke dua jurnal |
| Dari sumber lain | Kalimatnya disalin, diterjemahkan, atau hanya diubah sedikit dari tulisan orang lain, atau dibuat AI | tidak ada bantuan AI; saran: kutip dengan tanda petik, atau pahami lalu tulis dengan kata sendiri, dan tetap beri sitasi |

Di bawah tabel: "Kutipan panjang dan ucapan partisipan jangan disusun ulang."

**Langkah 3a, "Saya tulis ulang sendiri"** (dua pilihan pertama): kotak berisi salinan bagian itu. Perbandingan hanya **menyoroti**, tidak menolak, karena penulis berhak memperbaiki angka atau klaimnya sendiri; tidak ada centang yang diminta. Satu pengecualian: penanda yang tidak ada di naskah asal mematikan "Pakai di naskah" dan menawarkan kotak tempel jawaban AI. "Tulis sendiri" sesudah penolakan membuka bagian **asli**, dan sebelum dipakai menanyakan "Apakah ada kalimat dari jawaban AI yang Anda pakai?"; bila ya, pemakaian AI dicatat.

**Langkah 3b, "Minta bantuan AI pilihan saya"** (dua pilihan pertama): tujuan "Lebih jelas" (bawaan) atau "Lebih ringkas". Sebelum tombol Salin:

> Periksa dulu apakah jurnal dan rekan penulis Anda mengizinkan bantuan AI.
> Teks ini keluar dari komputer Anda ketika Anda menempelkannya di layanan AI. Angka yang ditulis dengan angka, sitasi, alamat, dan kutipan lebih dari dua kata sudah diganti kode seperti ⟦K7QX-N2⟧; Runtut mengembalikannya nanti. Bilangan dengan huruf, kode seperti ID7734, kutipan pendek, nama orang, tempat, lembaga, dan temuan Anda tetap terbaca. Layanan itu dapat menyimpan teks ini atau memakainya untuk melatih model. Jangan pakai untuk naskah rahasia, naskah orang lain yang Anda telaah, atau data partisipan.

Kotak instruksi dapat disunting; paragraf berkode di bawahnya hanya dapat dibaca. Yang disalin persis sama dengan yang tampak. Setelah "Salin", bagian aslinya tetap terlihat di atas kotak tempel dan tertulis: "Jangan tutup halaman ini sebelum jawabannya ditempel. Kodenya hanya bisa dipulihkan di sini." Bila "Simpan naskah di peramban ini" aktif, permintaan yang terbuka ikut disimpan dan dihapus setelah dipakai atau dibatalkan.

**Langkah 4, tempel jawaban**, lalu "Periksa". Kotaknya tetap dapat disunting dan diperiksa lagi.

**Langkah 5, hasil.** Beda kata ditampilkan dengan tandanya. "Pakai di naskah" mengganti bagian itu sebagai satu langkah Urungkan. Letak bagian itu ikut digeser pada setiap suntingan dan Urungkan. Bila teks di sana tidak sama lagi, bagian aslinya dicari di seluruh naskah: tepat satu tempat = dipakai; tidak ada atau lebih dari satu = hasilnya hanya dapat disalin, dan tertulis "Bagian ini sudah berubah di naskah, jadi tidak dapat diganti dari sini. Salin hasilnya lalu tempelkan di atas paragraf lama, atau tekan Urungkan sampai paragrafnya seperti semula."

Keadaan: belum memilih; memilih asal; menyusun; menunggu jawaban; ditolak; perlu dibaca; siap; sudah dipakai; bagian berubah. Permintaan yang menunggu ikut ditanyakan ketika halaman akan ditutup. Paling banyak satu permintaan terbuka per tab; "Batal" bertanya dahulu sebelum tulisan atau permintaan dibuang.

**Penyimpanan dan dua tab.** Bila "Simpan naskah" aktif, permintaan yang menunggu dan tulisan sendiri disimpan di kunci terpisah (`runtut-req`), menurut kode permintaan, paling banyak lima puluh. Tab yang membuka permintaan yang sama menampilkan versi terbarunya; hanya tab tempat penulis mengubah sesuatu yang menyimpannya, jadi tab yang diam tidak pernah menimpa. Permintaan lain yang masih menunggu disebut di langkah pertama dan dapat dibuka dari sana. Mengosongkan naskah atau membuka berkas tidak menghapusnya; hanya "Pakai", "Batal", "Hapus semua", dan mematikan penyimpanan yang menghapusnya dari penyimpanan; sesudah penyimpanan dimatikan, permintaan yang menunggu tetap ada selama halaman terbuka. Permintaan yang tampak di layar hanya ditutup oleh tab lain bila permintaan itu memang tersimpan lalu dipakai atau dibatalkan di sana: mematikan penyimpanan, "Hapus semua", dan penyimpanan penuh di tab lain tidak pernah mengosongkan panel yang sedang terbuka. Permintaan yang selesai meninggalkan tanda selesai selama satu jam, tanpa teks; hanya tanda itu yang menutupnya di tab lain, dan entri yang sekadar hilang ditulis lagi. Permintaan yang tidak dapat disimpan disebut di atas naskah dan ditanyakan saat halaman ditutup. "Kerjakan paragraf lain" membiarkan permintaan menunggu dan membuka pilihan paragraf.

**Draf sebelumnya.** Paling banyak lima puluh, terbaru di depan, di `runtut-prev`. Draf yang digantikan berkas atau naskah tab lain tetap ada sampai penulis menghapusnya; berkas yang belum diubah tidak disimpan karena masih ada di disk. Teks yang dikosongkan atau ditimpa hilang ketika penulis menulis yang baru di tab yang sama. Bila penyimpanan mati, daftar ini hanya ada selama halaman terbuka, dan halaman bertanya sebelum ditutup. Tab yang sedang menyusun ulang tidak mengikuti naskah tab lain, tetapi memberi tahu bahwa naskah di sana berbeda.

Sesudah dipakai, panel menulis bahwa bagiannya sudah diganti, dengan tombol "Urungkan" dan "Lihat di naskah". Kode permintaan yang tertempel di naskah, bukan di panel, disebut di atas naskah.

Di samping "Pakai di naskah" ada "Simpan catatan untuk jurnal" (bagian 5). Pada tulisan sendiri sesudah permintaan disalin ada "Kembali ke jawaban AI", dan bila penulis mengaku memakai kalimat AI, layanan dan versinya ditanyakan juga.

Tidak ada pemrosesan massal, "terima semua", skor kemiripan, skor AI, atau tujuan "lebih berbeda"/"humanize".

## 2. Kunci (`src/lock.js`)

`lock(teks, kode) → { teks, nilai }` dan `unlock`. **Kode permintaan**: empat huruf atau angka acak dari `crypto.getRandomValues`, tanpa yang mirip (0 O 1 I L), minimal satu huruf dan satu angka, tidak ada di bagian itu, ada di setiap penanda: ⟦K7QX-N2⟧. Dengan sekitar 900 ribu kemungkinan, jawaban untuk permintaan lain hampir selalu dikenali, juga sesudah halaman dimuat ulang atau di tab lain. Lapis kedua: bila jawaban berbagi kurang dari seperlima kata isi dengan naskah asal, jawabannya ditolak.

| Jenis | Huruf | Isi |
|---|---|---|
| sitasi dalam kurung | C | (Smith, 2020; Lee et al., 2021), dan [3–5], \cite{…}, [@kunci] yang berdiri di luar susunan kalimat |
| sitasi naratif | A | "Smith (2020)", \citet{…}, \textcite{…}, @kunci di luar kurung, serta [3] dan \cite{…} yang mengikuti kata depan atau "as" ("as shown in [3]") atau menjadi subjek; di permintaan disebut tunggal atau jamak |
| angka | N | angka beserta satuan, tanda, dan pembanding: "p < 0.05", "12.5%", "−0.42", "5 mg", "n = 40", rentang. Bilangan dengan huruf ("two", "twelve") tidak dikunci, tetapi dibandingkan |
| rumus | F | $…$, \[…\], perintah LaTeX, [MATH] |
| kutipan | Q | teks di dalam "…", “…”, ”…”, „…“, ‘…’, '…', «…», ‹…›, ``…'', \enquote{…}, atau lingkungan quote yang lebih dari dua kata. Bila kutipan panjang masih terbaca, panel memperingatkan |
| lain | L | URL, DOI, alamat surel, "Table 2", "Figure 1a", "Equation (3)" |

- Teks penulis yang bentuknya mirip penanda ([[N2]], ⟦N2⟧) tetap teks biasa: hanya penanda dengan kode permintaan yang dibaca, dan kode itu dipilih yang tidak ada di bagian itu.
- Sifat wajib: `unlock(baca(lock(t).teks)) === t`, dengan `baca` = pencocokan longgar bagian 4.
- `unlock` berjalan satu kali melewati jawaban dengan fungsi sebagai pengganti; nilai tidak pernah dipakai sebagai pola pengganti ("$1.5 million") dan hasil pemulihan tidak dibaca ulang.
- **Istilah tetap** = singkatan di bagian itu dan kata dalam kamus penulis, ditambah istilah yang ditulis penulis sendiri; daftarnya terlihat dan dapat diubah di bawah permintaan. Tidak diganti kode, dicantumkan sebagai "keep exactly", dan diperiksa sesudahnya tanpa membedakan huruf besar, tanda hubung, atau -s jamak.
- Bagian asli yang tidak diubah selalu lolos bagian 4 tanpa penolakan dan tanpa sorotan.

## 3. Permintaan yang disalin

Bahasa Inggris, pendek, sama untuk semua layanan: tugas (sunting satu paragraf karya ilmiah, bidang, ragam ejaan, tujuan); larangan (jangan menambah fakta, sumber, atau klaim; jangan mengubah tingkat kepastian; setiap kode harus ada tepat sekali dan tetap di samping kata yang diterangkannya); arti huruf kode; istilah tetap; bentuk jawaban: hanya paragraf hasil, di antara baris `BEGIN K7QX` dan `END K7QX`, masing-masing pada baris sendiri dengan baris kosong di sekitarnya. Lalu paragrafnya, dengan pembatas `TEXT K7QX`. Teks naskah disebut sebagai data. Judul, nama berkas, dan paragraf tetangga tidak ikut.

## 4. Menerima tempelan dari AI

**Asas (baru sejak draf 5).** Daftar kata tidak pernah lengkap: di putaran 5 beberapa pemeriksa menemukan perubahan makna yang lewat tanpa tanda. Karena itu setiap jawaban yang berbeda dari naskah asal selalu menampilkan **semua** kata yang hilang, semua kata baru, setiap angka dan sitasi yang kata di sampingnya berubah (sebelum → sesudah), kalimat yang hampir hilang, dan urutan kata yang berubah. Sejak draf 6 kata dibandingkan persis (high/highest, developing/developed, mM/MM), kata kecil (a, the, by, to) ditulis di baris sendiri, dan ditandai pula: tingkat, pelaku dan penderita kalimat pasif, serta "or" yang menjadi "and". Tombol "Pakai di naskah" baru hidup setelah penulis mencentang "Setiap perubahan sudah saya baca". Tidak ada lagi pesan "tidak menemukan perubahan". Daftar kata tetap dipakai untuk menolak yang jelas salah dan untuk mengurutkan yang perlu dilihat lebih dulu. Nomor 6, 7, dan 9 di bawah dibaca dengan asas ini.

Tambahan yang ditolak: satuan, tanda (− < > ± % $), dan batas ("or more" menjadi "or fewer") di samping angka; "associated with" menjadi kata kerja akibat (reduced, improved, …); lawan kata berawalan (consistent/inconsistent) dan positive/negative; "rarely", "hardly", "little" yang hilang; bilangan dalam aksara lain (½, １２); alamat baru; kode pemformatan; huruf dari abjad lain. Dua angka yang menyatu (12 dan 450 menjadi 12,450) dan kurung kode palsu juga ditolak. Permintaan perbaikan hanya memuat kode, tidak pernah nilainya. Nilai dikunci bersama satuan dan pangkatnya (2.4 × 10⁻³ s⁻¹, 2.5-fold, 6°12′30″ S).

1. Bila seluruh tempelan sama dengan permintaan: "Ini permintaannya, bukan jawabannya." Selain itu, teks permintaan yang ikut tertempel dibuang. Lalu diambil pasangan lengkap `BEGIN K7QX` … `END K7QX` **terakhir**. Hanya ada `BEGIN`: ambil semua sesudahnya, buang penutupnya, dan selalu sorot "Jawaban ini mungkin terpotong. Bandingkan kalimat terakhirnya." Tidak ada keduanya: seluruh tempelan, dikurangi pagar kode, tanda tebal `**`, baris pembuka yang berakhir ":", dan penutup seperti "Let me know …". Yang dibuang ditampilkan ("Tidak dipakai: …"). Dua pasangan yang isinya berbeda, setelah permintaan dibuang: pakai yang terakhir dan katakan.
2. Keadaan lain: tempelan kosong = "Tempel jawabannya dulu"; lebih dari 20.000 karakter = "Terlalu panjang. Tempel jawabannya saja."; jawaban yang jauh lebih panjang daripada bagian asli ditolak.
3. Kurung penanda dicocokkan longgar (⟦K7QX-N1⟧, [[K7QX-N1]], [K7QX-N1], 【K7QX-N1】, K7QX-N1); kode, huruf, dan nomornya harus tepat. Kode permintaan lain yang masih diingat: "Ini jawaban untuk bagian lain, yang diawali '…'."; yang tidak diingat: "Ini jawaban untuk permintaan sebelumnya."
4. Penanda hilang tetapi **semua** nilai yang hilang ada di teks tepat satu kali sebagai satuan utuh dan urutannya sama: dipasang kembali.
5. **Ditolak:** penanda hilang, berganda, atau tidak dikenal; angka atau sitasi baru; kutipan berubah; istilah tetap hilang; negasi bertambah, berkurang, atau pindah ke klausa lain; kepastian naik; pengecualian tanpa padanan; kata jumlah berubah (all/every, most, many, some, few, only, at least, at most, bilangan dengan huruf); kata di samping angka berubah kelasnya ({by} / {to} / {from} / {at least} / {more than, over} / {at most, up to} / {less than, below} / {about, approximately}); tambahan "significant(ly)", "strongly", "clearly", "always"; penanda C yang di jawaban menjadi subjek atau mengikuti "as/by/from/in/to", padahal di naskah asal tidak; lebih dari satu paragraf.
6. **Urutan penanda** boleh berubah, tetapi tidak pernah tanpa tanda. Untuk tiap penanda dicatat kata isi terdekat di kiri dan di kanan dalam klausa yang sama. Yang menentukan ialah kata yang **membedakan** satu penanda dari yang lain (rural/urban, men/women):
   - urutan dan kata pembedanya sama = tidak ditandai;
   - satu penanda kini berada di samping kata pembeda milik penanda lain, atau urutannya bertukar sedangkan kata pembedanya tidak = "Dua nilai mungkin tertukar", ditolak;
   - selain itu (kata di sekitarnya sudah diganti) = disorot dengan kedua kalimat berdampingan dan nilainya terisi: "Periksa apakah angka ini masih milik hal yang sama."
   - "respectively" di naskah asal atau jawaban: selalu disorot "Periksa pasangan nilai dan kelompoknya"; ditolak bila urutan penanda **atau** urutan kata bendanya berubah.
   Penukaran tidak disebut "pasti dikenali" di mana pun sebelum diukur (bagian 7).
7. **Disorot** (dapat dipakai setelah penulis menandai "Sudah saya baca"): kepastian turun, kata kerja temuan yang berubah dari lampau ke kini ("preferred" menjadi "prefer"), arah, kelompok, verba pelaporan, "such as" menjadi "namely", keterangan yang hilang, nama baru, panjang berubah lebih dari 40%, dan setiap bagian dengan dua sitasi atau lebih: "Periksa apakah tiap sitasi masih mendukung pernyataan yang sama."
8. Sesudah dipulihkan, hasil akhir dibandingkan dengan naskah asal sekali lagi dan diperiksa oleh mesin Runtut biasa.
9. Jawaban yang sama persis dengan naskah asal: "Teks ini sama dengan teks Anda. Tidak ada yang berubah." Tanpa tombol pakai.

Padanan yang tidak dihitung sebagai perubahan: "unless" = "except when" = "if … not"; "do not" = "does not" = "fail to"; "insignificant" = "not significant"; "no X" = "not any X" = "did not … X"; "not until" = "only after"; "two" = "both" hanya setelah "the/these/those/its/their"; "not only … but also" bukan negasi; bilangan di dalam kata majemuk (two-way, one-third) tidak dihitung.

Yang **bukan** padanan: "few" dan "a few"; "little" dan "a little"; "all … not" dan "not all" (urutan negasi dan all/every/only ikut dibandingkan).

**Daftar kata** (di `src/lock.js`, dipakai juga oleh uji):
- tangga kepastian: 1 may, might, could, possibly, perhaps; 2 suggest, appear, seem, tend, likely; 3 is associated with, is related to, correlate; 4 show, find, indicate, demonstrate, predict; 5 cause, lead to, prove, determine, always, certainly. Naik satu tingkat atau lebih = ditolak; turun = disorot; hanya ragam bentuk kata kerja yang sama = tidak dihitung.
- pengecualian: except, unless, apart from, excluding, other than, but not, only if.
- kelas angka: by, to, from, between, at least (no less than), more than (over, above), at most (up to, no more than), less than (fewer than, below, under), about (approximately, around, roughly), nearly (almost).
- klausa: potongan antara tanda baca dan "and, but, while, whereas, which, that, because, although, if". Bila pembagiannya meragukan (jumlah klausa berbeda lebih dari satu), hasilnya disorot, bukan ditolak.

**Pesan penolakan selalu menyebut tempatnya dan langkah berikutnya**:

| Kelas | Pesan |
|---|---|
| kode hilang | Jawaban AI menghilangkan 12.5%. |
| kode berganda atau asing | 12.5% muncul dua kali. / Kode ini bukan dari Runtut. |
| angka atau sitasi baru | AI menambahkan "2021", yang tidak ada di naskah Anda. |
| kutipan atau istilah berubah | "small area estimation" harus tetap sama. |
| kata tidak | Naskah Anda memuat "not" di bagian ini; jawabannya tidak (atau sebaliknya). |
| kepastian | AI menulis "causes", padahal naskah Anda "is associated with". Klaimnya menjadi lebih kuat. |
| pengecualian | Bagian "except …" hilang. |
| kata jumlah | "most" berubah menjadi "all". |
| kata di samping angka | "by 5%" berubah menjadi "to 5%". |
| nilai tertukar | Dua nilai mungkin tertukar: 12% dan 15%. |
| peran sitasi | Sitasi dalam kurung kini menjadi pokok kalimat. |
| lebih dari satu paragraf | Jawabannya lebih dari satu paragraf. |

Tombol sesudahnya sama untuk semua:
"Periksa lagi" sesudah kotaknya disunting, "Salin permintaan perbaikan" (menyebut kode atau katanya, tanpa teks naskah baru), dan "Tulis sendiri".

## 5. Pernyataan penggunaan AI

Saat "Pakai di naskah", Runtut menanyakan layanan dan versi modelnya (diingat untuk permintaan berikutnya). Yang dicatat bersama naskah: layanan, versi, tanggal, tujuan, dan judul bagian; tidak ada teks. Catatan ikut Urungkan. Tab Ringkasan menyusun draf pernyataan dari catatan itu, disalin lalu dikoreksi penulis di naskahnya (termasuk pemakaian di luar Runtut), dan mengatakan: letak pernyataan berbeda per jurnal (metode, ucapan terima kasih, atau surat pengantar); AI tidak pernah dicantumkan sebagai penulis. Draf itu memuat kalimat "The authors reviewed and edited the output and take full responsibility for the content", dengan catatan "Pertahankan hanya bila benar", dan di atasnya jumlah "n permintaan disalin, m tercatat dipakai". Bila penulis menyalin hasil dari Runtut tanpa "Pakai di naskah", Runtut menanyakan "Apakah hasil ini Anda pakai?".

Tempat catatan: bersama naskah bila "Simpan naskah di peramban ini" aktif; bila tidak, hanya selama halaman terbuka, dengan tulisan "Catatan ini hanya mencakup pemakaian sejak halaman ini dibuka. Salin pernyataannya sebelum menutup." dan pertanyaan saat halaman ditutup. Catatan pemakaian menjadi bagian dari naskah tersimpan (`runtut-text`), jadi ikut dihapus oleh "Hapus semua" dan ketika penyimpanan dimatikan, di semua tab.

Berkas berisi permintaan, jawaban, dan hasil akhir hanya dibuat bila penulis menekan "Simpan catatan untuk jurnal" di langkah 5. Di sampingnya tertulis: "Sesudah halaman ditutup, permintaan dan jawabannya tidak dapat diambil lagi."

## 6. Keamanan

Tempelan adalah teks asing: hanya ditampilkan sebagai teks, dibatasi 20.000 karakter; karakter tersembunyi dan arah tulisan dibuang dan disebutkan. Pembandingan berjalan langsung di halaman karena waktunya terbatas: jawaban paling banyak empat kali panjang bagian asli ditambah 2.000 karakter, dan masukan ganjil terburuk yang diuji selesai di bawah 1,5 detik (`test/lock.mjs`). Semua pola dibatasi panjangnya (pola alamat surel dan nama di `web/guard.js` sudah dibatasi di 0.4.1) dan diuji pada masukan 20.000 karakter yang berulang. CSP tetap melarang semua sambungan. Tidak ada tautan ke layanan AI.

## 7. Syarat lulus tahap ini

- `unlock(baca(lock(t).teks)) === t` pada 1.000 paragraf acak dan semua naskah uji, termasuk yang memuat bentuk mirip penanda.
- Jawaban untuk permintaan lain ditolak pada semua kasus uji; jawaban yang sama dengan bagian terkunci lolos tanpa sorotan pada semua naskah uji.
- 300 penukaran dua nilai, termasuk "in men and … in women", kata di sekitarnya yang diganti, dan "respectively": tidak satu pun lewat tanpa tanda.
- Tiap kelas tertutup di bagian 4.5: sedikitnya 300 perubahan buatan dari kalimat yang tidak dipakai menyusun aturan. Angka yang tidak tertangkap dan penulisan ulang setia yang ikut ditolak diukur dan **ditulis apa adanya** di dokumentasi; sasaran 0 dari 300 dan paling banyak 8 dari 300. Bila tidak tercapai, kelas itu tidak disebut dalam pesan 4.9.
- Uji peramban: tidak ada permintaan jaringan; satu Urungkan mengembalikan teks; pilihan ketiga dan keempat di langkah 2 tidak pernah menghasilkan permintaan; mengubah paragraf lain saat menunggu; memuat ulang halaman saat menunggu.
- Label "percobaan" tetap terpasang sampai ada penilaian dua orang penilai dan satu pemutus.

## 8. Hasil ukur (versi 0.5.6, `node eval/lock.mjs test`)

Naskah TETRA yang tidak dipakai menyusun aturan. Dari 1.516 perubahan buatan, 0 lewat tanpa tanda; dari 304 penukaran dua nilai, 276 ditolak dan 28 disorot. Perubahan itu dibuat dari jenis yang memang ada di daftar kata, jadi angka ini bukan bukti bahwa semua pergeseran makna dikenali. "Sebab untuk hubungan" tidak punya contoh di naskah uji ini. Dari 47 paragraf yang disunting editor profesional, 8 ditolak (17%), 32 disorot, dan 7 hanya menampilkan daftar kata yang berubah; sasaran 8 dari 300 **tidak tercapai**. Penolakan yang keliru dapat diatasi penulis dengan menyunting jawaban di kotaknya.
