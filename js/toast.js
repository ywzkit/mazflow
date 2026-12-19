// Content script (classic). Toast GAGAL: bertumpuk, tidak hilang sendiri, tersimpan sampai user menutupnya.
// Tersimpan di storage (autoFlowFailedToasts), jadi tetap muncul setelah reload.
const Toast = (() => {
  const KEY = "autoFlowFailedToasts";
  const MAX_VISIBLE = 5;
  let panel = null;
  let el = {};
  let items = [];

  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
    .naf-toasts { display: flex; flex-direction: column; gap: 8px; width: 340px; }
    .naf-toast-head { display: flex; align-items: center; justify-content: space-between; font-size: 12px; color: #fff; }
    .naf-toast-head button { background: none; border: 1px solid rgba(255,255,255,.5); color: #fff; border-radius: 6px;
      padding: 2px 8px; cursor: pointer; font-size: 12px; }
    .naf-toast { background: #fff; color: #111827; border-left: 4px solid #dc2626; border-radius: 8px;
      box-shadow: 0 8px 24px rgba(0,0,0,.25); padding: 10px 12px; font-size: 12px; }
    .naf-toast-title { font-weight: 600; color: #991b1b; margin-bottom: 4px; }
    .naf-toast-text { color: #374151; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .naf-toast-msg { color: #6b7280; margin-top: 4px; }
    .naf-toast-actions { display: flex; gap: 6px; margin-top: 8px; }
    .naf-toast-actions button { border: 1px solid #d1d5db; background: #fff; border-radius: 6px; padding: 3px 8px;
      cursor: pointer; font-size: 12px; }
    .naf-toast-close { margin-left: auto; border: none !important; font-size: 14px; line-height: 1; }
    .naf-toast-more { background: #fff; border: 1px solid #d1d5db; border-radius: 8px; padding: 6px; cursor: pointer; font-size: 12px; }
  `;

  function buildToast(entry) {
    const box = document.createElement("div");
    box.className = "naf-toast";

    const title = document.createElement("div");
    title.className = "naf-toast-title";
    title.textContent = "Prompt gagal";

    const text = document.createElement("div");
    text.className = "naf-toast-text";
    text.textContent = entry.text;
    text.title = entry.text;

    const msg = document.createElement("div");
    msg.className = "naf-toast-msg";
    msg.textContent = entry.message || "Tidak ada keterangan.";

    const actions = document.createElement("div");
    actions.className = "naf-toast-actions";
    const view = document.createElement("button");
    view.textContent = "Lihat Antrean";
    view.addEventListener("click", () => {
      Card.toggle(true);
      Card.switchTab("queue");
    });
    const close = document.createElement("button");
    close.className = "naf-toast-close";
    close.textContent = "✕";
    close.title = "Tutup";
    close.addEventListener("click", () => remove(entry.id));
    actions.append(view, close);

    box.append(title, text, msg, actions);
    return box;
  }

  function render() {
    el.list.innerHTML = "";
    el.list.replaceChildren();
    el.wrap.hidden = items.length === 0;
    el.count.textContent = items.length ? `${items.length} prompt gagal belum ditutup` : "";
    el.clearAll.hidden = items.length < 2;

    items.slice(0, MAX_VISIBLE).forEach((entry) => el.list.appendChild(buildToast(entry)));
    const hidden = items.length - MAX_VISIBLE;
    el.more.hidden = hidden <= 0;
    el.more.textContent = `+${hidden} lainnya`;
  }

  async function save() {
    await Bridge.set(KEY, items);
  }

  function add(entry) {
    if (items.some((i) => i.id === entry.id)) return;
    items.unshift(entry);
    save();
    render();
  }

  function remove(id) {
    items = items.filter((i) => i.id !== id);
    save();
    render();
  }

  function clearAll() {
    items = [];
    save();
    render();
  }

  async function init() {
    const host = UI.mount({
      id: "naf-toast-root",
      style: CSS,
      html: `<div class="naf-toasts">
        <div class="naf-toast-head"><span class="naf-toast-count"></span><button class="naf-toast-clearall">Tutup semua</button></div>
        <div class="naf-toast-list"></div>
        <button class="naf-toast-more" hidden></button>
      </div>`,
    });
    panel = host;
    host.host.style.cssText = "position:fixed;left:20px;bottom:20px;z-index:2147483646;";
    const q = (s) => host.root.querySelector(s);
    el = {
      wrap: q(".naf-toasts"),
      count: q(".naf-toast-count"),
      clearAll: q(".naf-toast-clearall"),
      list: q(".naf-toast-list"),
      more: q(".naf-toast-more"),
    };
    el.clearAll.addEventListener("click", clearAll);
    el.more.addEventListener("click", () => {
      Card.toggle(true);
      Card.switchTab("queue");
    });

    items = (await Bridge.get(KEY, [])) || [];
    render();

    window.addEventListener("naf:event", (e) => {
      const d = e.detail;
      if (!d || d.type !== "item-failed") return;
      add({
        id: `${Date.now()}-${d.index}`,
        text: d.text || "",
        message: d.message || "",
        at: Date.now(),
      });
    });
  }

  return { init, add, remove };
})();
