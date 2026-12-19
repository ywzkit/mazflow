// ES module (background). Aturan nama & folder unduhan, serta menunggu unduhan selesai.
import { store } from "./utils.js";

const KEY_FOLDER = "downloadFolder";

// Nama yang diminta content script untuk unduhan berikutnya (sekali pakai).
let expected = null; // { name, since }

const EXT_BY_MIME = { "image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp", "video/mp4": ".mp4", "video/webm": ".webm" };

// Listener top-level: beri nama & folder jika sumbernya Flow (flow.google.com / labs.google / blob dari keduanya).
chrome.downloads.onDeterminingFilename.addListener((item, suggest) => {
  store.get(KEY_FOLDER, "").then((raw) => {
    const folder = sanitizeFolderName(raw);
    const source = `${item.url || ""} ${item.finalUrl || ""} ${item.referrer || ""}`.toLowerCase();
    const fromFlow = source.includes("google") || source.includes("googleusercontent");
    if (!fromFlow) return suggest();

    let filename = item.filename;
    if (expected) {
      const ext = (filename.match(/\.[a-z0-9]{2,5}$/i) || [])[0] || EXT_BY_MIME[item.mime] || "";
      filename = `${expected.name}${ext}`;
      expected = null;
    }
    const full = folder ? `${folder}/${filename}` : filename;
    suggest({ filename: full, conflictAction: "uniquify" });
  });
  return true;
});

export function sanitizeFolderName(value) {
  return String(value).trim().replace(/[\\:*?"<>|]/g, "").replace(/^\.+|\.+$/g, "").replace(/\/{2,}/g, "/").slice(0, 120);
}

export async function expectDownload(name, since) {
  expected = { name: sanitizeFolderName(String(name)).replace(/[\\/]/g, "_") || "MazFlow", since };
  return { ok: true };
}

// Tunggu unduhan yang dimulai setelah `since` sampai selesai.
export async function waitForDownloadSince(since, timeoutMs = 120000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const items = await chrome.downloads.search({
      startedAfter: new Date(since).toISOString(),
      orderBy: ["-startTime"],
      limit: 10,
    });
    const interrupted = items.find((i) => i.state === "interrupted");
    if (interrupted) throw new Error(`Download terhenti (${interrupted.error || "tidak diketahui"}).`);
    const done = items.find((i) => i.state === "complete");
    if (done) return { id: done.id, filename: done.filename };
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("Download belum selesai dalam batas waktu.");
}
