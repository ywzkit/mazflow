// Content script (classic). Referensi gambar (ingredient) di Flow.
// Pilih asset dari menu "Add ingredients" lalu klik "Add to prompt", atau upload lewat menu yang sama
// (user memilih file di dialog) lalu extension memilih asset barunya.
const Reference = (() => {
  const SEL = {
    addBtn: Selectors.addBtn,
    chip: Selectors.chip,
    assetItem: Selectors.assetItem,
    search: Selectors.searchInput,
  };

  const norm = (t) => Dom.normalizeText(t || "").toLowerCase();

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

  function chipCount() {
    return document.querySelectorAll(SEL.chip).length;
  }

  function assetEntries() {
    return Array.from(document.querySelectorAll(SEL.assetItem)).map((el) => ({
      title: el.querySelector(Selectors.assetTitle)?.textContent.trim() || "",
      subtitle: el.querySelector(Selectors.assetSubtitle)?.textContent.trim() || "",
      btn: el.closest("button"),
    })).filter((e) => e.btn);
  }

  async function openAddMenu() {
    if (assetEntries().length) return;
    const btn = document.querySelector(SEL.addBtn);
    if (!btn) throw new Error('Tombol "Add ingredients" tidak ditemukan.');
    btn.click();
    const ok = await waitFor(() => assetEntries().length || document.querySelector(SEL.search), 5000);
    if (!ok) throw new Error("Menu referensi (asset) tidak terbuka.");
  }

  // Cari asset berdasarkan nama. Kosong = gambar terbaru di daftar. Mengembalikan tombol asset (belum diklik).
  async function findAsset(name) {
    if (name) {
      const input = document.querySelector(SEL.search);
      if (input) {
        Dom.setNativeValue(input, name);
        input.dispatchEvent(new Event("input", { bubbles: true }));
        await Dom.sleep(900);
      }
    }
    const want = norm(name);
    const hit = assetEntries().find((e) => (want
      ? norm(e.title) === want || norm(e.title).includes(want)
      : e.subtitle.toLowerCase() === "image"));
    if (!hit) throw new Error(name ? `Referensi "${name}" tidak ditemukan di asset.` : "Tidak ada asset gambar.");
    return hit;
  }

  function findAddToPromptButton() {
    return Array.from(document.querySelectorAll("button"))
      .find((b) => Dom.isVisible(b) && norm(b.textContent) === "add to prompt") || null;
  }

  // Pasang asset ke prompt. Klik asset di panel biasanya langsung memasukkannya sebagai ingredient
  // dan menutup panel. Tombol "Add to prompt" hanya dipakai bila chip belum muncul.
  async function attach(assetBtn) {
    const before = chipCount();
    assetBtn.click();
    const ok = await waitFor(() => chipCount() > before || findAddToPromptButton(), 5000);
    if (!ok) throw new Error("Klik asset tidak memasukkan referensi ke prompt box.");
    if (chipCount() <= before) {
      findAddToPromptButton().click();
      const added = await waitFor(() => chipCount() > before, 5000);
      if (!added) throw new Error("Referensi belum masuk ke prompt box.");
    }
    await Dom.sleep(400);
  }

  // Pastikan referensi sudah ada di prompt box. Kalau sudah ada chip, tidak melakukan apa-apa.
  async function ensure(name) {
    if (chipCount() > 0) return false;
    await openAddMenu();
    const hit = await findAsset(name || "");
    await attach(hit.btn);
    return true;
  }

  // Upload: buka menu, klik "Upload media", user memilih file, lalu asset baru dipasang otomatis.
  async function uploadAndPick() {
    await openAddMenu();
    const seen = new Set(assetEntries().map((e) => e.title + "|" + e.subtitle));
    const upload = Array.from(document.querySelectorAll("button"))
      .find((b) => Dom.isVisible(b) && norm(b.textContent).includes("upload media"));
    if (!upload) throw new Error('Tombol "Upload media" tidak ditemukan.');
    upload.click();

    const fresh = await waitFor(() => assetEntries().find((e) => !seen.has(e.title + "|" + e.subtitle)), 180000);
    if (!fresh) throw new Error("Upload tidak terdeteksi dalam 3 menit.");
    await Dom.sleep(600);
    await attach(fresh.btn);
    return fresh.title;
  }

  return { ensure, uploadAndPick, chipCount };
})();
