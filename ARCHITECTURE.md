# ARCHITECTURE — MazFlow (internal)

Extension internal untuk mengantrekan prompt di Google Flow (video & gambar). Hanya aktif di halaman project:
`https://flow.google.com/project/<id>` (lihat `manifest.json` → `content_scripts.matches`).

## Konteks eksekusi
- **Content script** (`js/*.js` klasik, satu scope global, urutan dari `manifest.json`): seluruh UI dan engine antrean berjalan di sini. Antrean tetap jalan selama tab project terbuka, walau popup ditutup.
- **Service worker** (`js/background.js`, ES module): router pesan. Klik CDP (`cdp.js`) dan pengaturan unduhan (`downloads.js`). Tidak menyimpan state di variabel global.
- **Popup** (`views/popup.html` + `js/popup.js`, Alpine CSP): tampilkan/sembunyikan tombol MazFlow, dan buka project terakhir.

Tidak ada halaman options. Pengaturan folder unduhan ada di card.

## Modul content script
| File | Namespace | Isi |
|---|---|---|
| `icons.js`, `ui.js` | `Icons`, `UI` | util starter (UI = Shadow DOM) |
| `config.js` | `Config` | timing & timeout |
| `selectors.js` | `Selectors`, `Health` | **semua selector DOM Flow ada di sini**. `Health.missing()` cek elemen wajib |
| `dom.js` | `Dom` | klik, visibilitas, util umum |
| `composer.js` | `Composer` | kunci & isi prompt box (execCommand, fallback CDP) |
| `generate.js` | `Generate` | pilih mode, klik "Start generation", fallback CDP |
| `reference.js` | `Reference` | referensi gambar: pilih asset, upload, pasang chip |
| `results.js` | `Results` | pantau hasil (kunci tile), deteksi gagal, retry, unduh via klik kanan |
| `queue.js` | `Queue` | engine antrean: state, status per prompt, watchdog, stop/force |
| `card.js` | `Card` | UI floating: tombol ⚡ (bisa digeser), tab Kontrol / Antrean / Log, impor file, resume |
| `content.js` | `Bridge` | ENTRY. Satu-satunya file yang memakai `chrome.*` untuk pesan dan storage. Guard path `/project/` |

## Alur pesan
```
card.js ──Queue.start/stop/force/getState──▶ queue.js (in-page, langsung)
queue.js ──window event "naf:event"──▶ card.js (status, log, tabel)
results.js / generate.js / reference.js ──Bridge.call("type", payload)──▶ background.js (router)
background.js ──▶ cdp.js (chrome.debugger: klik CDP, klik kanan, sisip teks)
background.js ──▶ downloads.js (aturan nama, tunggu unduhan)
```
Format pesan: request `{type: "namespace:aksi", payload}`, response `{ok: true, data}` atau `{ok: false, error}`. `Bridge.call` mengubahnya menjadi `{success, result, error}`. Timeout Bridge mengikuti `payload.timeoutMs` jika ada.

Handler background: `ping`, `image:cdp-generate`, `tile:cdp-rightclick`, `composer:cdp-insert`, `download:expect`, `download:wait`.

## Penyimpanan (`chrome.storage.local`)
`fabPos`, `fabVisible`, `downloadFolder`, `autoFlowPromptDraft`, `autoFlowMode`, `refEnabled`, `refName`, `autoFlowQueueState` (dipakai untuk resume), `lastProjectUrl`.

## Antrean
- Setiap prompt punya status: `pending`, `running`, `done`, `failed`. Disimpan di `Queue.state.items`.
- Setelah reload, card menawarkan **Lanjutkan** untuk prompt yang belum `done`.
- Gagal generate dari Flow (`flow-error-tile`): retry sekali setelah 30 detik. Kalau gagal lagi, antrean berhenti.
- Watchdog: tanpa kemajuan 3 menit, antrean melaporkan error.
- Hentikan paksa: setelah 4 detik, tombol Stop berubah menjadi "Hentikan paksa". Antrean baru tidak bisa mulai sebelum proses lama selesai (`Queue.alive`).

## Unduhan hasil
Klik kanan tile → **Download** → kualitas tertinggi yang aktif (4K, 2K, 1K, 1080p, 720p, 360p; 270p GIF tidak dipakai). Hasil baru ditentukan lewat kunci tile (`data-media-id`, atau token `/asb/` di URL media), bukan elemen DOM. Nama file memuat kunci tile.

## CSS
- Card: `Card.CSS` disuntikkan lewat `UI.mount({ style })`. Tailwind tidak dimuat ke halaman Flow.
- Popup: `tailwind.css` + `popup.css`.

## Pengujian
- `python3 tests/test_selectors.py`: setiap selector di `selectors.js` harus ada di dump DOM di `tests/fixtures/`. Selector `alert` bersifat opsional.
- `node tests/test_parsers.js`: parser impor TXT/CSV.

Perbarui fixture dan `selectors.js` bersama-sama saat Flow berubah.

## Risiko yang diketahui
- Selector Flow bisa berubah tanpa pemberitahuan. Cek `Health` dan tes selector setelah update Flow.
- Permission `debugger` menampilkan peringatan ke user. Untuk penggunaan internal ini diterima.
