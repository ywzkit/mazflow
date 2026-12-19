// Content script (classic). Cari & isi composer prompt Flow, kunci composer.
const Composer = {
  state: { promptBox: null, composer: null },
};

(() => {
async function waitForStablePromptBox(timeoutMs) {
  const started = Date.now();

  while (Date.now() - started < timeoutMs) {
    if (Composer.state.promptBox && Composer.state.promptBox.isConnected && !Dom.isDisabled(Composer.state.promptBox)) {
      return Composer.state.promptBox;
    }

    const box = findPromptBox();
    if (box) {
      Composer.state.promptBox = box;
      Composer.state.composer = findComposerContainer(box);
      return box;
    }

    await Dom.sleep(250);
  }

  throw new Error("Composer prompt yang sama tidak ditemukan di halaman Flow.");
}

function findPromptBox() {
  // Selector presisi dari DOM Flow terbaru.
  const exact = document.querySelector(Selectors.promptBox);
  if (exact && Dom.isVisible(exact)) return exact;

  const selectors = [
    'div[role="textbox"][contenteditable="true"]',
    '[contenteditable="true"][data-slate-editor="true"]',
    '[contenteditable="true"][aria-multiline="true"]',
    'textarea[placeholder]',
    'textarea',
    'input[type="text"][placeholder]'
  ];

  const candidates = selectors.flatMap((selector) => Array.from(document.querySelectorAll(selector)));
  const unique = [...new Set(candidates)].filter(Dom.isVisible);

  if (unique.length === 0) return null;

  unique.sort((a, b) => scorePromptBox(b) - scorePromptBox(a));
  return unique[0];
}

function scorePromptBox(el) {
  const meta = Dom.describeElement(el);
  let score = 0;
  if (el.getAttribute("role") === "textbox") score += 20;
  if (el.getAttribute("contenteditable") === "true") score += 15;
  if (/prompt|describe|what.*create|imagine|generate|buat|deskrips/i.test(meta)) score += 25;
  const rect = el.getBoundingClientRect();
  if (rect.width > 250) score += 10;
  if (rect.height > 40) score += 6;
  if (rect.bottom > window.innerHeight * 0.45) score += 4;
  return score;
}

async function setTextboxContentHybrid(el, text, mode) {
  Dom.focusWithoutScroll(el);
  await clearEditable(el);

  const source = String(text || "");
  if (!source.trim()) throw new Error("Prompt kosong.");

  // VIDEO PATH MUST STAY EXACTLY AS BEFORE.
  if (mode !== "image") {
    const match = source.match(/^(\S+)([\s\S]*)$/);
    if (!match) throw new Error("Prompt kosong.");

    const firstWord = match[1];
    const remainder = match[2] || "";

    for (const ch of firstWord) {
      Queue.assertNotStopped();
      await insertCharacter(el, ch);
      await Dom.sleep(Dom.randomBetween(Config.TYPE_MIN_MS, Config.TYPE_MAX_MS));
    }

    await Dom.sleep(500);
    await Generate.waitForStartButton(2200);

    if (remainder) {
      await insertTextBlock(el, remainder);
      await Dom.sleep(180);
    }
  } else {
    // IMAGE ONLY: full prompt fast typewriter, then Enter submit.
    for (const ch of source) {
      Queue.assertNotStopped();
      await insertCharacter(el, ch);
      await Dom.sleep(Dom.randomBetween(Config.IMAGE_TYPE_MIN_MS, Config.IMAGE_TYPE_MAX_MS));
    }
    await Dom.sleep(220);
  }

  const actual = Dom.normalizeText(Dom.readEditableText(el));
  const expected = Dom.normalizeText(source);
  if (actual !== expected) {
    throw new Error("Isi prompt pada composer tidak sama dengan prompt sumber. Proses dihentikan agar tidak menghasilkan prompt yang salah.");
  }

  el.dispatchEvent(new Event("change", { bubbles: true }));
}

async function insertTextBlock(el, text) {
  if (!text) return;
  await insertText(el, text);
}

async function clearEditable(el) {
  if (Dom.isNativeTextInput(el)) {
    Dom.setNativeValue(el, "");
    el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "deleteContentBackward", data: null }));
    return;
  }

  Dom.selectAllContent(el);
  try {
    document.execCommand("delete", false);
  } catch (_) {
    el.textContent = "";
  }
  el.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "deleteContentBackward", data: null }));
  Dom.placeCaretAtEnd(el);
  await Dom.sleep(30);
}

// Ketik lewat execCommand (menghasilkan beforeinput/input asli yang dibaca ProseMirror).
// Jika gagal, fallback ke Input.insertText via CDP (background), supaya state Flow ikut berubah.
async function insertCharacter(el, ch) {
  await insertText(el, ch);
}

async function insertText(el, text) {
  if (Dom.isNativeTextInput(el)) {
    Dom.setNativeValue(el, (el.value || "") + text);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }
  el.focus({ preventScroll: true });
  Dom.placeCaretAtEnd(el);
  let ok = false;
  try { ok = document.execCommand("insertText", false, text); } catch (_) {}
  if (!ok || !Dom.readEditableText(el).includes(text.trim().slice(-1))) {
    el.focus({ preventScroll: true });
    Dom.placeCaretAtEnd(el);
    const res = await Bridge.call("composer:cdp-insert", { text });
    if (!res.success) throw new Error(`Gagal mengetik ke prompt box: ${res.error}`);
  }
}

function findComposerContainer(textbox) {
  let node = textbox.parentElement;
  let best = textbox.parentElement;

  for (let depth = 0; depth < 8 && node && node !== document.body; depth += 1) {
    const controls = Array.from(node.querySelectorAll?.('button, [role="button"]') || []);
    const visibleControls = controls.filter(Dom.isVisible);

    // Prefer the smallest ancestor that owns the textbox and at least one control.
    if (visibleControls.length >= 1 && visibleControls.length <= 10) {
      best = node;
      const rect = node.getBoundingClientRect();
      const textRect = textbox.getBoundingClientRect();
      if (rect.width <= Math.max(textRect.width * 1.8, 900) && rect.height <= Math.max(textRect.height * 5, 360)) {
        return node;
      }
    }
    node = node.parentElement;
  }

  return best || textbox.parentElement;
}

  Object.assign(Composer, { waitForStablePromptBox, findPromptBox, scorePromptBox, setTextboxContentHybrid, insertTextBlock, clearEditable, insertCharacter, findComposerContainer });
})();
