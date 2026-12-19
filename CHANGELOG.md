# CHANGELOG

Format: tambah entri baru di atas. Catat perubahan yang signifikan saja.

## 0.5.0 — Notifikasi di halaman
- Toast gagal (`js/toast.js`): setiap prompt yang gagal muncul sebagai toast bertumpuk di kiri bawah. Tidak hilang sendiri, ditutup lewat ✕ atau "Tutup semua". Disimpan di storage, jadi tetap muncul setelah reload.
- Modal ringkasan (`js/modal.js`): muncul saat antrean selesai, dihentikan, atau berhenti karena error. Isinya jumlah berhasil, gagal, dan belum dijalankan, beserta daftar prompt yang gagal.
- Queue mengirim event `item-failed` untuk setiap prompt gagal.

## 0.4.1 — Popup & ikon
- Popup: tombol "Buka Flow" dikembalikan (fokus tab Flow yang sudah ada, atau buka baru). Tombol "Project terakhir" tetap ada.
- Ikon baru tanpa huruf: simbol play dengan aliran panah dan titik kuning.

## 0.4.0 — Internal: project-only, resume, tabel antrean, impor, pengujian
- Content script hanya aktif di `https://flow.google.com/project/*`.
- Popup: tombol show/hide MazFlow (`fabVisible`), dan tombol buka project terakhir (`lastProjectUrl`).
- Halaman options dihapus. Folder unduhan diatur di card.
- Resume: setelah reload, card menawarkan lanjutkan untuk prompt yang belum selesai.
- Tab Antrean: status per prompt (menunggu, berjalan, selesai, gagal) dengan tombol Ulangi untuk yang gagal.
- Impor prompt dari `.txt` atau `.csv` dengan pratinjau sebelum dipakai. CSV memakai kolom `prompt` bila ada.
- Pengecekan DOM sebelum mulai (`Health`). Elemen wajib yang hilang membatalkan start dengan pesan jelas.
- Semua selector Flow dipusatkan di `js/selectors.js`.
- Pengujian: `tests/test_selectors.py` (regresi selector dari dump DOM) dan `tests/test_parsers.js`.
- Dibersihkan: kode viewer lama, handler background yang tidak dipakai, `drag.js`, dan helper scroll.

## 0.3.3 — Penanganan gagal generate dari Flow
- Tile `flow-error-tile` dikenali langsung sebagai gagal (tidak menunggu timeout). Pesan dari Flow ditampilkan di log.
- Retry otomatis sekali lewat tombol `Retry` di tile yang gagal, setelah jeda 30 detik.
- Kalau retry juga gagal, antrean berhenti. Prompt berikutnya tidak dijalankan dan tetap ada di kotak prompt.

## 0.3.2 — Referensi langsung dari panel asset
- Klik asset di panel langsung memasukkannya sebagai ingredient, lalu panel menutup. Tombol "Add to prompt" hanya cadangan kalau chip belum muncul.

## 0.3.1 — Perbaikan error referensi & stop
- Perbaikan `ReferenceError: QueueStoppedError is not defined` di `dom.js`. Pengecekan error stop sekarang lewat `error.name`.
- Penambahan referensi dianggap berhasil jika ada chip setelah klik "Add to prompt".

## 0.3.0 — Referensi gambar
- Modul baru `js/reference.js`: pilih asset dari menu "Add ingredients", cari nama asset, klik "Add to prompt", tunggu chip muncul.
- Referensi dipasang sekali sebelum prompt pertama. Kalau chip sudah ada, tidak dipasang ulang. Kalau chip hilang, dipasang ulang.
- Card: checkbox "Pakai referensi gambar", kolom nama asset (kosong = gambar terbaru), dan tombol "Upload referensi baru". Tombol upload membuka menu Flow, user memilih file, lalu asset baru dipilih otomatis.
- Upload tetap dilakukan user di dialog file. Extension tidak bisa memilih file dari disk.

## 0.2.9 — Antrean tidak lagi berhenti diam-diam
- Timeout pesan ke background mengikuti durasi tugasnya. Sebelumnya tunggu unduhan (120 detik) dibatasi 30 detik.
- Watchdog: jika tidak ada kemajuan 3 menit, antrean melaporkan error dengan langkah terakhir, tidak diam.

## 0.2.8 — Perbaikan salah unduh (hasil lama ikut terunduh)
- Hasil baru ditentukan lewat kunci tile (data-media-id, atau token /asb/ di URL media), bukan elemen DOM yang bisa dibuat ulang oleh virtual scroll.
- Snapshot sebelum generate diambil setelah grid di-scroll ke atas.
- Hasil baru hanya tile dari atas sampai ketemu tile yang sudah ada di snapshot.
- Sebelum klik kanan, kunci tile dicek ulang. Kalau berubah, proses dibatalkan.
- Nama file memuat potongan kunci tile, misalnya `MazFlow_001_<kunci>_1.mp4`, supaya hasil bisa dicocokkan dengan generate-nya.

## 0.2.7 — Unduh lewat klik kanan (tanpa detail)
- Unduh hasil lewat context menu: klik kanan tile, pilih Download, lalu kualitas tertinggi yang aktif (4K, 2K, 1K, 1080p, 720p, 360p). Viewer detail tidak dipakai lagi.
- Fallback: klik kanan tepercaya via CDP (`tile:cdp-rightclick`) jika klik kanan DOM tidak memunculkan menu.
- Menu ditutup dengan Escape setelah setiap unduhan.

## 0.2.6 — Perbaikan unduh video & log langkah
- Video: `flow-video-tile` membungkus `flow-pending-tile` saat generate, dan tidak punya `data-media-id`. Tile sekarang dilacak lewat elemen DOM, bukan id saja.
- Hasil 0 file sekarang dilaporkan sebagai gagal, tidak lagi "selesai".
- Setiap langkah (ketik, generate, tunggu, unduh, tersimpan) tampil di tab Log.

## 0.2.5 — Tombol kembali ke Start
- Setelah antrean selesai atau berhenti, engine mengirim event `idle` dengan state terbaru. Sebelumnya tombol bisa tertinggal di "Stop" karena event selesai dikirim sebelum status running dimatikan.

## 0.2.4 — Unduh lewat detail & kualitas tertinggi
- Hasil dibuka dengan klik tile, lalu tombol `Download media` (aria-label) dipakai. Menu kualitas dipilih dari yang tertinggi dan aktif: 4K, 2K, 1K (gambar), 1080p, 720p, 360p (video). 270p GIF tidak dipakai.
- Nama file diberikan ke unduhan berikutnya lewat `download:expect`, dengan folder dari pengaturan.
- Extension menunggu unduhan selesai lewat `download:wait` (chrome.downloads.search), lalu menutup detail lewat tombol Back.
- Pesan Bridge baru: `download:expect`, `download:wait`.

## 0.2.3 — Unduh hasil & hentikan paksa
- Hasil diunduh langsung dari URL media di tile (`flow-image-tile` / `flow-video-tile`, `img.src` atau `video.src`) lewat `chrome.downloads`. Viewer dihapus dari alur (`viewer.js` dihapus).
- Deteksi tile baru memakai `data-media-id`. Tile dibuat ditandai `flow-pending-tile`.
- Output x2 per prompt: semua tile baru diunduh.
- Nama file: `MazFlow_<nomor>_<prompt>_<n>.png|mp4`.
- Hentikan paksa: setelah 4 detik, tombol Stop berubah jadi "Hentikan paksa" dan aktif. Antrean baru tidak bisa dijalankan sebelum proses lama benar-benar keluar (`Queue.alive`).
- Pesan ke background punya timeout 30 detik supaya tidak macet selamanya.

## 0.2.2 — Perbaikan tombol generate disabled
- Ketik prompt hanya lewat execCommand (tanpa event sintetis). Fallback: Input.insertText via CDP (`composer:cdp-insert`), agar state Flow ikut berubah dan tombol Start aktif.
- Deteksi "sudah mulai" tidak lagi menganggap tombol disabled sebagai generate berjalan.

## 0.2.1 — DOM Flow terbaru
- Generate: selector presisi dari DOM Flow baru. Mode dipilih lewat toggle Image/Video di panel settings, lalu klik `button[aria-label="Start generation"]`. Heuristik skoring lama dihapus.
- Fallback klik tepercaya lewat CDP jika klik DOM tidak memicu generate. Fallback keyboard (Enter/Spasi) dihapus karena bisa mengetik ke prompt.
- Prompt box: `div[role=textbox][aria-label="What do you want to create?"]` didahulukan.
- Stop: tombol menampilkan "Menghentikan..." sampai engine benar-benar berhenti. Engine mengecek stop di setiap tahap tunggu.
- UI: tombol ⚡ bisa digeser sendiri (posisi disimpan), card mengikuti posisi tombol. Card punya tab Kontrol dan Log.

## 0.2.0 — MazFlow (rename dari Nano Auto Flow)
- Nama aplikasi diganti menjadi MazFlow, ikon baru.
- Engine antrean Nano Auto Flow 1.6.0 dipindah ke modul content script (`queue`, `composer`, `generate`, `results`, `viewer`, `dom`, `config`).
- UI floating (tombol ⚡ + card) di Shadow DOM lewat `card.js` dan `UI.mount`. Side panel dihapus.
- Popup hanya mengarahkan ke halaman Flow. Options berisi default folder download.
- Background: router `handlers` dengan `cdp.js` (klik CDP & MAIN world) dan `downloads.js`.
- Permission: `storage`, `activeTab`, `downloads`, `debugger`, `scripting`. Host: `https://flow.google.com / labs.google/*`.
- Pengecualian aturan starter: `content.js` (`Bridge`) adalah satu-satunya tempat `chrome.*` untuk pesan dan storage, dan helper content script memakai `Bridge` lewat global.

## Belum dirilis
- Tambah `npm run release` (setup + zip bernama versi)

## 0.1.0 — 2026-11-06
- Struktur awal, manifest, background router, utils
- Demo picker elemen, panel Shadow DOM (`ui.js`), options
- README dengan aturan proyek, ARCHITECTURE
