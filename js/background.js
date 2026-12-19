// Service worker (module). Hanya router pesan. Logic berat -> cdp.js / downloads.js.
import { store } from "./utils.js";
import { expectDownload, waitForDownloadSince } from "./downloads.js";
import {
  runImageCdpGenerate,
  runCdpInsertText,
  runCdpRightClick,
} from "./cdp.js";

const tabIdOf = (sender) => {
  const id = sender?.tab?.id;
  if (!Number.isInteger(id)) throw new Error("Tab tidak valid.");
  return id;
};

// Daftar handler: "namespace:aksi" -> (payload, sender) => data
const handlers = {
  "ping": () => ({ at: Date.now() }),

  "image:cdp-generate": (_p, sender) => runImageCdpGenerate(tabIdOf(sender)),
  "tile:cdp-rightclick": (payload, sender) => runCdpRightClick(tabIdOf(sender), payload?.x, payload?.y),
  "composer:cdp-insert": (payload, sender) => runCdpInsertText(tabIdOf(sender), payload?.text),
  "download:expect": (payload) => expectDownload(payload?.name, payload?.since),
  "download:wait": (payload) => waitForDownloadSince(payload?.since, payload?.timeoutMs),
};

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const fn = handlers[msg?.type];
  if (!fn) return; // bukan pesan untuk background
  Promise.resolve(fn(msg.payload, sender))
    .then((data) => sendResponse({ ok: true, data }))
    .catch((e) => sendResponse({ ok: false, error: e.message }));
  return true; // wajib: respons async
});
