// Content script (classic). Util DOM, klik, scroll. Tanpa chrome.*.
const Dom = {};

(() => {
function focusWithoutScroll(el) {
  try { el.focus({ preventScroll: true }); } catch (_) { el.focus(); }
  try { el.click(); } catch (_) {}
  try { el.focus({ preventScroll: true }); } catch (_) { el.focus(); }
  if (!isNativeTextInput(el)) placeCaretAtEnd(el);
}

function setNativeValue(el, value) {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
  if (descriptor && descriptor.set) descriptor.set.call(el, value);
  else el.value = value;
}

function isNativeTextInput(el) {
  return el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement;
}

function activateButtonByKeyboard(target) {
  if (!target) return;
  try { target.focus?.({ preventScroll: true }); } catch (_) {}

  const variants = [
    { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, charCode: 13 },
    { key: ' ', code: 'Space', keyCode: 32, which: 32, charCode: 32 }
  ];

  for (const base of variants) {
    const opts = { ...base, bubbles: true, cancelable: true, composed: true };
    try { target.dispatchEvent(new KeyboardEvent('keydown', opts)); } catch (_) {}
    try { target.dispatchEvent(new KeyboardEvent('keypress', opts)); } catch (_) {}
    try { target.dispatchEvent(new KeyboardEvent('keyup', opts)); } catch (_) {}
  }
}

function invokeFrameworkClick(target) {
  if (!target) return false;
  let invoked = false;
  const keys = Object.keys(target);

  const reactPropsKey = keys.find((k) => k.startsWith('__reactProps$'));
  const reactFiberKey = keys.find((k) => k.startsWith('__reactFiber$'));
  const vueKey = keys.find((k) => k.startsWith('__vueParentComponent'));

  const clickLike = ['onClick', 'onMouseDown', 'onMouseUp', 'onPointerDown', 'onPointerUp'];

  if (reactPropsKey && target[reactPropsKey]) {
    const props = target[reactPropsKey];
    for (const name of clickLike) {
      if (typeof props[name] === 'function') {
        try { props[name]({ type: name.toLowerCase(), target, currentTarget: target, preventDefault() {}, stopPropagation() {} }); invoked = true; } catch (_) {}
      }
    }
  }

  if (reactFiberKey && target[reactFiberKey]) {
    let fiber = target[reactFiberKey];
    for (let i = 0; fiber && i < 6; i += 1, fiber = fiber.return) {
      const props = fiber.memoizedProps || fiber.pendingProps;
      if (!props) continue;
      for (const name of clickLike) {
        if (typeof props[name] === 'function') {
          try { props[name]({ type: name.toLowerCase(), target, currentTarget: target, preventDefault() {}, stopPropagation() {} }); invoked = true; } catch (_) {}
        }
      }
    }
  }

  if (vueKey && target[vueKey]) {
    try {
      const vnode = target[vueKey];
      const props = vnode?.vnode?.props || vnode?.subTree?.props || {};
      for (const name of ['onClick', 'onMousedown', 'onMouseup']) {
        const fn = props?.[name];
        if (typeof fn === 'function') { try { fn({ target, currentTarget: target }); invoked = true; } catch (_) {} }
      }
    } catch (_) {}
  }

  return invoked;
}

function submitClosestForm(target) {
  try {
    const form = target.closest?.('form');
    if (!form) return false;

    const submitter = form.querySelector('button[type="submit"], input[type="submit"], button:not([type]), [role="button"]');
    if (typeof form.requestSubmit === 'function') {
      try { form.requestSubmit(submitter || undefined); return true; } catch (_) {}
    }

    const submitEvent = new Event('submit', { bubbles: true, cancelable: true });
    if (form.dispatchEvent(submitEvent)) {
      try { form.submit(); } catch (_) {}
      return true;
    }
  } catch (_) {}
  return false;
}

function findClickableAncestor(node, stopAt) {
  let el = node;
  while (el && el !== document.body) {
    if (el.matches?.('button, [role="button"], a, [type="button"], [type="submit"]')) return el;
    if (stopAt && el === stopAt) break;
    el = el.parentElement;
  }
  return null;
}

function pressEnterOnComposer(el) {
  if (!el) return;
  focusWithoutScroll(el);
  placeCaretAtEnd(el);

  const keyOpts = {
    key: 'Enter',
    code: 'Enter',
    keyCode: 13,
    which: 13,
    charCode: 13,
    bubbles: true,
    cancelable: true,
    composed: true
  };

  const targets = [el, document.activeElement, el.parentElement, document, window].filter(Boolean);
  for (const t of targets) {
    try { t.dispatchEvent(new KeyboardEvent('keydown', keyOpts)); } catch (_) {}
  }
  for (const t of targets) {
    try { t.dispatchEvent(new KeyboardEvent('keypress', keyOpts)); } catch (_) {}
  }
  for (const t of targets) {
    try { t.dispatchEvent(new KeyboardEvent('keyup', keyOpts)); } catch (_) {}
  }
}

function safeClick(el) {
  if (!el || !isVisible(el) || isDisabled(el)) {
    throw new Error("Kontrol yang akan diklik tidak lagi tersedia.");
  }
  el.click();
}

function clickWithoutScroll(el) {
  if (!el || !isVisible(el) || isDisabled(el)) {
    throw new Error("Kontrol yang akan diklik tidak lagi tersedia.");
  }
  try { el.focus({ preventScroll: true }); } catch (_) {}
  el.click();
}

function dispatchEscape() {
  const target = document.activeElement || document.body;
  target.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Escape",
    code: "Escape",
    keyCode: 27,
    which: 27,
    bubbles: true,
    cancelable: true
  }));
  target.dispatchEvent(new KeyboardEvent("keyup", {
    key: "Escape",
    code: "Escape",
    keyCode: 27,
    which: 27,
    bubbles: true,
    cancelable: true
  }));
}

function describeElement(el) {
  if (!el) return "";
  const parts = [
    el.textContent,
    el.getAttribute?.("aria-label"),
    el.getAttribute?.("title"),
    el.getAttribute?.("data-tooltip"),
    el.getAttribute?.("data-testid"),
    el.getAttribute?.("name"),
    el.getAttribute?.("value"),
    el.getAttribute?.("type"),
    typeof el.className === "string" ? el.className : "",
    (el.innerHTML || "").slice(0, 1200)
  ];

  const iconNames = Array.from(el.querySelectorAll?.("span, i") || [])
    .map((node) => node.textContent)
    .filter(Boolean);

  return normalizeText(parts.concat(iconNames).filter(Boolean).join(" ")).toLowerCase();
}

function isVisible(el) {
  if (!el || !(el instanceof Element)) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  const style = window.getComputedStyle(el);
  return style.visibility !== "hidden" && style.display !== "none" && Number(style.opacity || 1) > 0.02;
}

function isDisabled(el) {
  return Boolean(
    el.disabled ||
    el.getAttribute?.("aria-disabled") === "true" ||
    el.hasAttribute?.("disabled")
  );
}

function centerDistance(a, b) {
  const ax = a.left + a.width / 2;
  const ay = a.top + a.height / 2;
  const bx = b.left + b.width / 2;
  const by = b.top + b.height / 2;
  return Math.hypot(ax - bx, ay - by);
}

function compareDocumentOrderNewestFirst(a, b) {
  const position = a.compareDocumentPosition(b);
  if (position & Node.DOCUMENT_POSITION_FOLLOWING) return 1;
  if (position & Node.DOCUMENT_POSITION_PRECEDING) return -1;
  return 0;
}

function readEditableText(el) {
  if (!el) return "";
  if (isNativeTextInput(el)) return el.value || "";
  const clone = el.cloneNode(true);
  clone.querySelectorAll?.('[data-slate-placeholder="true"], [data-placeholder]').forEach((node) => {
    if (!node.textContent?.trim()) node.remove();
  });
  return clone.textContent || "";
}

function selectAllContent(el) {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  selection.removeAllRanges();
  selection.addRange(range);
}

function placeCaretAtEnd(el) {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
}

function normalizeText(value) {
  return String(value)
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function randomBetween(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toErrorMessage(error) {
  if (error && error.name === "QueueStoppedError") return error.message;
  return error && error.message ? error.message : String(error);
}

  Object.assign(Dom, { focusWithoutScroll, setNativeValue, isNativeTextInput, activateButtonByKeyboard, invokeFrameworkClick, submitClosestForm, findClickableAncestor, pressEnterOnComposer, safeClick, clickWithoutScroll, dispatchEscape, describeElement, isVisible, isDisabled, centerDistance, compareDocumentOrderNewestFirst, readEditableText, selectAllContent, placeCaretAtEnd, normalizeText, randomBetween, sleep, toErrorMessage });
})();
