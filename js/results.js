// Content script (classic). Pantau tile hasil di grid Flow (virtual scroll, terbaru di atas),
// tentukan hasil baru lewat KUNCI tile, lalu unduh lewat klik kanan -> Download -> kualitas tertinggi.
// Kunci tile: data-media-id (gambar) atau token di URL media /asb/<token> (gambar & video).
const Results = (() => {
  const TILE_SEL = Selectors.tiles;
  const CONTAINER_SEL = Selectors.tileContainer;
  const PENDING_SEL = Selectors.pending;
  const ERROR_SEL = Selectors.error;
  const VIEWPORT_SEL = Selectors.viewport;
  // Urutan kualitas dari tertinggi. 270p (GIF) sengaja tidak dipakai.
  const QUALITY_ORDER = ["4K", "2K", "1K", "1080p", "720p", "360p"];

  function getResultTiles() {
    return Array.from(document.querySelectorAll(TILE_SEL));
  }

  // Kunci stabil per tile. Elemen DOM bisa dibuat ulang oleh virtual scroll, jadi tidak dipakai sebagai kunci.
  function tileKey(tile) {
    const id = tile.querySelector(Selectors.mediaId)?.getAttribute("data-media-id");
    if (id) return id;
    for (const el of tile.querySelectorAll("img, video, source")) {
      const src = el.currentSrc || el.src || el.getAttribute("src") || "";
      const m = src.match(/\/asb\/([A-Za-z0-9_-]{16,})/);
      if (m) return m[1];
    }
    return null;
  }

  // Tile dalam urutan DOM (atas -> bawah = terbaru -> lama), hanya yang punya kunci.
  function orderedTiles() {
    return getResultTiles()
      .map((tile) => ({ tile, key: tileKey(tile) }))
      .filter((e) => e.key);
  }

  function tileByKey(key) {
    return orderedTiles().find((e) => e.key === key)?.tile || null;
  }

  // Grid virtual scroll: pastikan bagian paling atas (hasil terbaru) sudah dirender.
  async function scrollToTop() {
    const viewport = document.querySelector(VIEWPORT_SEL);
    if (viewport) {
      viewport.scrollTop = 0;
      await Dom.sleep(800);
    }
  }

  // Dipanggil SEBELUM generate: catat semua tile yang sudah ada.
  async function snapshotResults() {
    await scrollToTop();
    const entries = orderedTiles();
    return {
      keys: new Set(entries.map((e) => e.key)),
      errors: document.querySelectorAll(ERROR_SEL).length,
      count: getResultTiles().length,
      topKey: entries[0]?.key || null,
      time: Date.now(),
    };
  }

  function pageShowsGenerationBusy() {
    return document.querySelector(PENDING_SEL) !== null;
  }

  function findGenerationErrorText() {
    const alert = Array.from(document.querySelectorAll(Selectors.alert))
      .map((el) => Dom.normalizeText(el.textContent || ""))
      .find((t) => /gagal|failed|error/i.test(t));
    return alert || "";
  }

  // Tile siap: tidak ada pending di dalamnya, dan media (jika terdeteksi) sudah termuat.
  function isReady(tile) {
    if (tile.querySelector(PENDING_SEL)) return false;
    const img = tile.querySelector("img");
    if (img && img.src) return img.complete && img.naturalWidth > 0;
    const video = tile.querySelector("video");
    if (video) return video.readyState >= 2;
    return true;
  }

  // Hasil baru = tile DARI ATAS sampai ketemu tile yang sudah ada di snapshot.
  // Tile lama yang dirender ulang atau muncul karena scroll tidak ikut terhitung.
  function newEntries(snapshot) {
    const fresh = [];
    for (const entry of orderedTiles()) {
      if (snapshot.keys.has(entry.key)) break;
      fresh.push(entry);
    }
    return fresh;
  }

  async function waitFor(fn, timeoutMs) {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      Queue.assertNotStopped();
      const v = fn();
      if (v) return v;
      await Dom.sleep(250);
    }
    return null;
  }

  // Error dari Flow dengan informasi tile dan pesannya.
  function flowFailure(errorEl) {
    const title = Dom.normalizeText(errorEl.querySelector(Selectors.errorTitle)?.textContent || "Failed");
    const detail = Dom.normalizeText(errorEl.querySelector(Selectors.errorSubtitle)?.textContent || "");
    const message = detail ? `${title}. ${detail}` : title;
    const err = new Error(`Flow gagal generate: ${message}`);
    err.flowFailed = true;
    err.flowMessage = message;
    err.tile = errorEl.closest("flow-video-tile, flow-image-tile") || errorEl;
    return err;
  }

  // Klik tombol Retry di tile yang gagal. Mengembalikan false jika tombolnya tidak ada.
  async function retryFailed(tile) {
    const btn = tile?.querySelector(Selectors.retryBtn);
    if (!btn || !tile.isConnected) return false;
    Dom.clickWithoutScroll(btn);
    await Dom.sleep(1500);
    return true;
  }

  // Tunggu sampai semua hasil baru selesai (tidak ada pending) dan stabil. Mengembalikan daftar kunci.
  async function waitForNewResults(snapshot, timeoutMs) {
    const started = Date.now();
    let lastKey = "";
    let stableSince = 0;

    while (Date.now() - started < timeoutMs) {
      Queue.assertNotStopped();

      // Kegagalan Flow: tile error baru muncul (tanpa kunci, jadi dicek lewat jumlahnya).
      const errorTiles = document.querySelectorAll(ERROR_SEL);
      if (errorTiles.length > (snapshot.errors || 0)) {
        throw flowFailure(errorTiles[0]);
      }

      const error = findGenerationErrorText();
      if (error) throw new Error(`Generate gagal di Flow: ${error}`);

      const fresh = newEntries(snapshot);
      const ready = fresh.filter((e) => isReady(e.tile));
      const busy = pageShowsGenerationBusy();

      if (ready.length > 0 && !busy) {
        const key = ready.map((e) => e.key).join("|");
        if (key !== lastKey) {
          lastKey = key;
          stableSince = Date.now();
        } else if (Date.now() - stableSince >= Config.RESULT_STABLE_MS) {
          return ready.map((e) => e.key);
        }
      } else {
        lastKey = "";
      }
      await Dom.sleep(600);
    }
    throw new Error("Hasil baru tidak muncul setelah batas tunggu.");
  }

  // Klik kanan tile -> menu -> "Download" -> pilih kualitas tertinggi yang aktif.
  // Fallback: klik kanan tepercaya via CDP jika klik kanan DOM tidak memunculkan menu.
  function contextTargetOf(tile) {
    return tile.closest(CONTAINER_SEL) || tile;
  }

  function findMenuItem(label) {
    return Array.from(document.querySelectorAll(Selectors.menuItem))
      .find((b) => b.querySelector(Selectors.menuLabel)?.textContent.trim() === label) || null;
  }

  async function openContextMenu(tile) {
    const target = contextTargetOf(tile);
    target.scrollIntoView({ block: "center" });
    await Dom.sleep(250);

    const r = target.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    target.dispatchEvent(new MouseEvent("contextmenu", {
      bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2, view: window,
    }));

    let item = await waitFor(() => findMenuItem("Download"), 1500);
    if (!item) {
      const res = await Bridge.call("tile:cdp-rightclick", { x, y });
      if (!res.success) throw new Error(`Klik kanan gagal: ${res.error}`);
      item = await waitFor(() => findMenuItem("Download"), 3000);
    }
    if (!item) throw new Error("Menu klik kanan (Download) tidak muncul.");
    return item;
  }

  function qualityButtons() {
    const map = new Map();
    for (const btn of document.querySelectorAll(Selectors.menuItem)) {
      const label = btn.querySelector(Selectors.menuLabel)?.textContent.trim();
      if (label && QUALITY_ORDER.includes(label)) map.set(label, btn);
    }
    return map.size ? map : null;
  }

  async function pickBestQuality(downloadItem) {
    downloadItem.click();
    let options = await waitFor(qualityButtons, 1500);
    if (!options) {
      downloadItem.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
      options = await waitFor(qualityButtons, 2000);
    }
    if (!options) throw new Error("Submenu kualitas Download tidak terbuka.");

    for (const label of QUALITY_ORDER) {
      const btn = options.get(label);
      if (btn && !btn.disabled && btn.getAttribute("aria-disabled") !== "true") return { label, btn };
    }
    throw new Error("Tidak ada pilihan kualitas yang aktif.");
  }

  function closeMenus() {
    Dom.dispatchEscape();
    Dom.dispatchEscape();
  }

  // Unduh hasil berdasarkan kunci. Tile dicari ulang dan kuncinya dicek sebelum klik kanan,
  // supaya tidak pernah mengunduh tile yang salah.
  async function downloadResults(keys, baseName) {
    let saved = 0;
    for (const key of keys) {
      Queue.assertNotStopped();
      const tile = tileByKey(key);
      if (!tile) throw new Error(`Hasil ${key.slice(0, 8)} sudah tidak ada di grid (DOM berubah).`);
      if (tileKey(tile) !== key) throw new Error("Kunci tile berubah sebelum diunduh. Dibatalkan.");

      const downloadItem = await openContextMenu(tile);
      const { label, btn } = await pickBestQuality(downloadItem);

      saved += 1;
      const name = `${baseName}_${key.slice(0, 8)}_${saved}`;
      const since = Date.now();
      await Bridge.call("download:expect", { name, since });
      Dom.clickWithoutScroll(btn);

      updateDownloadStatus(`Mengunduh ${key.slice(0, 8)} (${label})...`);
      const done = await Bridge.call("download:wait", { since, timeoutMs: 120000 });
      if (!done.success) throw new Error(`Download gagal: ${done.error}`);
      Queue.emit("step", `Tersimpan: ${done.result?.filename || name} (${label}, kunci ${key.slice(0, 8)})`);

      closeMenus();
      await Dom.sleep(700);
    }
    if (saved === 0) throw new Error("Tidak ada hasil yang bisa diunduh.");
    return saved;
  }

  function updateDownloadStatus(text) {
    Queue.emit("step", text);
  }

  return {
    getResultTiles,
    snapshotResults,
    pageShowsGenerationBusy,
    findGenerationErrorText,
    waitForNewResults,
    retryFailed,
    downloadResults,
  };
})();
