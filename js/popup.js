// Popup (module + Alpine CSP). Tampilkan/sembunyikan tombol MazFlow dan buka project terakhir.
import { store, activeTab } from "./utils.js";

const PROJECT_RE = /^https:\/\/flow\.google\.com\/project\//i;

document.addEventListener("alpine:init", () => {
  Alpine.data("popup", () => ({
    fabVisible: true,
    status: "Memuat...",

    async init() {
      this.fabVisible = (await store.get("fabVisible", true)) !== false;
      const tab = await activeTab();
      this.status = PROJECT_RE.test(tab?.url || "")
        ? "Anda sedang di project Flow. Tombol MazFlow aktif."
        : "MazFlow hanya aktif di halaman project Flow.";
    },

    async toggleFab(visible) {
      this.fabVisible = visible;
      await store.set("fabVisible", visible);
    },

    // Buka beranda Flow (fokus ke tab yang sudah ada bila ada).
    async openFlow() {
      const tabs = await chrome.tabs.query({ url: "https://flow.google.com/*" });
      if (tabs.length) {
        await chrome.tabs.update(tabs[0].id, { active: true });
        await chrome.windows.update(tabs[0].windowId, { focused: true });
      } else {
        await chrome.tabs.create({ url: "https://flow.google.com/" });
      }
      window.close();
    },

    async openProject() {
      const last = await store.get("lastProjectUrl", "");
      if (!PROJECT_RE.test(last || "")) {
        this.status = "Belum ada project yang tercatat. Buka project Flow dulu.";
        return;
      }
      const tab = await activeTab();
      if (PROJECT_RE.test(tab?.url || "")) await chrome.tabs.update(tab.id, { active: true });
      else await chrome.tabs.create({ url: last });
      window.close();
    },
  }));
});
