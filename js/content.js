// ENTRY content script. Wajib paling akhir di manifest. Satu-satunya tempat yang memakai chrome.* (lewat Bridge).
// Bridge: kirim pesan ke background dengan protokol { type, payload } dan kembalikan { success, result, error }.
const Bridge = {
  call(type, payload) {
    return new Promise((resolve) => {
      const budget = payload?.timeoutMs ? payload.timeoutMs + 15000 : 30000; // tunggu background sesuai durasi tugasnya
      const timer = setTimeout(() => resolve({ success: false, error: "Background tidak merespons (timeout)." }), budget);
      try {
        chrome.runtime.sendMessage({ type, payload }, (res) => {
          clearTimeout(timer);
          const err = chrome.runtime.lastError;
          if (err) return resolve({ success: false, error: err.message });
          resolve(res?.ok
            ? { success: true, result: res.data }
            : { success: false, error: res?.error || "Tidak ada respons." });
        });
      } catch (e) {
        clearTimeout(timer);
        resolve({ success: false, error: e.message });
      }
    });
  },
  async get(key, fallback = null) {
    const r = await chrome.storage.local.get(key);
    return r[key] ?? fallback;
  },
  set(key, value) {
    return chrome.storage.local.set({ [key]: value }).catch(() => {});
  },
};

(() => {
  if (window.__EXT_LOADED__) return;
  window.__EXT_LOADED__ = true;
  // Hanya aktif di halaman project: https://flow.google.com/project/<id>
  if (!/^\/project\//.test(location.pathname)) return;
  Bridge.set("lastProjectUrl", location.href);
  Card.mount();
  Toast.init();
  Modal.init();
  // Popup bisa menyembunyikan/menampilkan tombol MazFlow.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && "fabVisible" in changes) Card.setVisible(changes.fabVisible.newValue !== false);
  });
})();
