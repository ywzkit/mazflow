# Extension Starter (Chrome MV3)

Starter Chrome extension: Manifest V3, JavaScript biasa tanpa bundler, Alpine.js (build CSP), Tailwind v4.

**Mulai cepat:** `npm run setup`, lalu `chrome://extensions` → Developer mode → Load unpacked → pilih folder ini. Detail di bagian 10.

**Untuk AI:** README ini adalah sumber aturan proyek. Baca seluruhnya, plus `ARCHITECTURE.md`, sebelum menulis kode. Ikuti struktur dan pola di bawah, jangan menebak.

## 1. Struktur folder (tetap, jangan tambah folder baru)

```
manifest.json
css/    input.css (sumber Tailwind) · tailwind.css (hasil generate, jangan edit)
        popup.css (CSS tulis tangan untuk popup/options) · extra.css (CSS untuk halaman web)
icons/  icon-16/32/48/128.png
js/     background.js  service worker, ES module, hanya router pesan
        utils.js       ES module: send(), store, activeTab(). Untuk background/popup/options
        popup.js       logic popup (Alpine.data)
        options.js     logic options (Alpine.data)
        content.js     ENTRY content script, selalu terakhir di manifest
        icons.js drag.js ui.js picker.js grab.js   contoh content script helper (ui.js = Shadow DOM)
vendor/ alpine.csp.min.js   (hasil `npm run vendor`, jangan edit)
views/  popup.html · options.html
README.md        aturan proyek (file ini)
ARCHITECTURE.md  konteks eksekusi, alur pesan, dependensi modul
CHANGELOG.md     riwayat perubahan signifikan
```

Fitur baru = file baru di `js/` (flat). Subfolder `js/<fitur>/` baru boleh kalau file di `js/` > 20.

## 2. Dua jenis JS, JANGAN dicampur

| Jenis | File | Aturan |
|---|---|---|
| **ES module** | background.js, utils.js, popup.js, options.js | boleh `import`/`export` |
| **Content script (classic)** | icons, drag, picker, grab, content, + file baru | DILARANG `import`/`export`. Semua file berbagi satu scope global |

Aturan content script:
- Setiap file mendefinisikan SATU objek namespace: `const Nama = { ... }` (PascalCase, unik).
- Urutan file di `content_scripts.js` pada manifest menentukan dependensi. `content.js` (entry) selalu terakhir.
- File helper tidak memanggil `chrome.*`. Hanya `content.js` yang boleh memakai `chrome.runtime`.
- Jangan akses `utils.js` dari content script (module tidak bisa dimuat di sini).
- Class CSS yang diinject ke halaman web wajib berprefix `ext-` dan ditaruh di `css/extra.css`. JANGAN load `tailwind.css` ke halaman web.
- Entry dibungkus IIFE + guard `window.__EXT_LOADED__`.

## 3. Pesan antar bagian (satu protokol)

Request : `{ type: "namespace:aksi", payload }`
Response: `{ ok: true, data }` atau `{ ok: false, error }`

- Semua handler didaftarkan di objek `handlers` di `js/background.js`.
- Popup/options pakai `send(type, payload)` dari `utils.js` (throw jika gagal).
- Content script memakai `chrome.runtime.sendMessage` langsung dan mengecek `res.ok`.
- Popup ke content script: `chrome.tabs.sendMessage(tab.id, { type })`, di-handle di `content.js`.
- Handler async wajib `return true` (sudah ditangani router, jangan dihapus).

## 4. Storage
Selalu lewat `store` di `utils.js` (`chrome.storage.local`). Key berupa konstanta di atas file yang memakainya. Jangan pakai `localStorage`. Jika bentuk data berubah, tulis migrasi agar data lama user tidak rusak.

## 5. Alpine.js (build CSP) — batasan keras
- Logic HANYA di `Alpine.data("nama", () => ({...}))` di file `js/*.js`. Di HTML cukup `x-data="nama"`.
- Di HTML hanya boleh: nama properti, getter, atau panggilan method sederhana (`@click="save"`, `x-text="item.text"`, `x-show="empty"`).
- DILARANG di HTML: ekspresi kompleks (`!a`, `a && b`, `a + 1`, ternary, literal object/array). Buat getter di komponen (`get empty() {}`).
- Tidak ada inline `<script>` atau `onclick=""` (diblokir CSP).
- Urutan script di HTML: `<script type="module" src="../js/x.js">` dulu, lalu `<script defer src="../vendor/alpine.csp.min.js">`.
- Daftar komponen lewat event `alpine:init`.

## 6. Tailwind
- Tulis class langsung di `views/*.html` dan string HTML di `js/*.js`.
- Setelah menambah class baru, jalankan `npm run css` (atau `npm run css:watch`). Jangan edit `css/tailwind.css`.
- CDN Tailwind tidak jalan di extension.

## 7. Larangan MV3 / CSP
- Tidak ada script dari CDN/URL eksternal. Library harus disimpan lokal di `vendor/`.
- Tidak ada `eval`, `new Function`, inline script.
- Tidak ada kode remote.
- Permission seminimal mungkin. Tambah ke `manifest.json` hanya jika benar-benar dipakai, dan sebutkan alasannya.
- `content_scripts.matches` dipersempit ke domain yang dibutuhkan, jangan `<all_urls>` kalau tidak perlu.

## 8. Gaya kode
- JavaScript modern (const/let, async/await, arrow function), tanpa TypeScript, tanpa framework lain.
- Satu file = satu tanggung jawab. File > 300 baris dipecah.
- Komentar singkat di baris pertama tiap file: jenis (module/content script) + tujuannya.
- Bahasa UI dan komentar: Indonesia. Nama variabel/fungsi: Inggris.
- Jangan ubah struktur folder atau tambah dependensi/build tool tanpa diminta.

## 9. Checklist menambah fitur
1. Butuh logic di halaman web? Buat `js/nama.js` (`const Nama = {...}`), daftarkan di `manifest.json` SEBELUM `content.js`, panggil dari `content.js`.
2. Butuh data/proses? Tambah handler `"nama:aksi"` di `background.js`.
3. Butuh UI? Tambah markup di `views/*.html`, logic di `Alpine.data` pada `popup.js`/`options.js`.
4. Permission baru? Update `manifest.json` dan jelaskan.
5. Class Tailwind baru? Ingatkan user menjalankan `npm run css`.
6. Sebutkan file mana saja yang diubah/dibuat.
7. Perbarui `
## 10. Setup & jalankan
```
npm run setup      # install, salin Alpine CSP ke vendor/, generate tailwind.css
```
Lalu `chrome://extensions` → Developer mode → Load unpacked → pilih folder ini.
Setiap ubah `content_scripts` atau `background`, klik reload di halaman extensions dan reload tab target.
Build rilis: `npm run release` (install + generate CSS + Alpine + zip). Hasilnya `<name>-v<versi>.zip`, misalnya `extension-starter-v0.1.0.zip`; versi diambil dari `manifest.json`, jadi naikkan `version` di sana sebelum rilis. `npm run zip` saja untuk zip tanpa build ulang.

## 11. Mengganti nama proyek
Edit `name`, `description`, `version` di `manifest.json`, `name` di `package.json`, dan icon di `icons/`.

## 12. Pola umum: kebutuhan → API → permission

Tambah permission hanya jika baris ini dipakai. Semua kode `chrome.*` ini ditaruh di `background.js` kecuali disebut lain. Listener WAJIB didaftarkan di top-level file (service worker bisa mati kapan saja, jangan simpan state di variabel, jangan `setInterval`; pakai `chrome.storage` dan `alarms`).

| Kebutuhan | API | Permission / manifest | Catatan |
|---|---|---|---|
| Menu klik kanan | `chrome.contextMenus.create` di `onInstalled`, `onClicked` top-level | `contextMenus` | |
| Shortcut keyboard | `chrome.commands.onCommand` | manifest `commands` | |
| Side panel | `chrome.sidePanel` | `sidePanel` + `side_panel.default_path` | halaman baru `views/sidepanel.html` + `js/sidepanel.js` |
| Notifikasi | `chrome.notifications.create` | `notifications` | |
| Tugas berkala | `chrome.alarms.create` + `onAlarm` | `alarms` | minimal 30 detik |
| Fetch ke server lokal / API | `fetch` di background | `host_permissions` URL tujuan | content script di https tidak boleh fetch ke http (mixed content), kirim pesan ke background |
| Cookies | `chrome.cookies.get/getAll` | `cookies` + host_permissions domain | |
| Clipboard baca/tulis | `navigator.clipboard` | `clipboardRead` / `clipboardWrite` | jalankan di popup/options/content, bukan service worker |
| Download file | `chrome.downloads.download` | `downloads` | |
| Jalankan script di tab saat diminta | `chrome.scripting.executeScript` | `scripting` + `activeTab` | alternatif content_scripts statis |
| Buka tab / window | `chrome.tabs.create` | tidak perlu | |
| Baca url/title tab | `chrome.tabs.query` | `activeTab` biasanya cukup, `tabs` hanya jika perlu semua tab | |
| Badge di icon | `chrome.action.setBadgeText` | tidak perlu | |
| Simpan data | `store` di `utils.js` | `storage` (sudah ada) | |

## 13. UI di dalam halaman web (Shadow DOM)

- Pakai `UI.mount({ id, html, css })` dari `js/ui.js`, jangan `appendChild` elemen biasa ke halaman.
- `content.js` yang memberi URL CSS: `chrome.runtime.getURL("css/tailwind.css")`. File CSS itu sudah terdaftar di `web_accessible_resources` pada manifest. CSS lain yang dipakai di shadow root harus ditambahkan ke sana juga.
- Agar bisa digeser: `Drag.enable(panel.host, handleElement)`.
- Class Tailwind di dalam shadow root bekerja, tapi beberapa utilitas yang bergantung `@property` (mis. shadow, ring, gradient) bisa tidak muncul. Jika perlu, tulis CSS biasa lewat parameter `style`.
- Jangan ubah CSS halaman host. Style global di `extra.css` hanya untuk elemen sementara berprefix `ext-` (highlight, toast).
