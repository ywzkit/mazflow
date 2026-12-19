// ES module. Dipakai background, popup, options. JANGAN dimuat sebagai content script.

/** Kirim pesan ke background. Mengembalikan `data` atau throw Error. */
export async function send(type, payload) {
  const res = await chrome.runtime.sendMessage({ type, payload });
  if (!res?.ok) throw new Error(res?.error || "No response");
  return res.data;
}

/** Wrapper chrome.storage.local. */
export const store = {
  async get(key, fallback = null) {
    const r = await chrome.storage.local.get(key);
    return r[key] ?? fallback;
  },
  async set(key, value) {
    await chrome.storage.local.set({ [key]: value });
  },
  async remove(key) {
    await chrome.storage.local.remove(key);
  },
};

/** Tab aktif di window saat ini. */
export async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}
