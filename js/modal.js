// Content script (classic). Modal ringkasan saat antrean selesai, berhenti, atau gagal total.
// Tidak tersimpan: hanya muncul saat event terminal terjadi.
const Modal = (() => {
  let panel = null;
  let el = {};

  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
    .naf-backdrop { position: fixed; inset: 0; background: rgba(15,23,42,.45); display: flex;
      align-items: center; justify-content: center; }
    .naf-backdrop[hidden] { display: none; }
    .naf-modal { width: 380px; max-width: calc(100vw - 32px); max-height: 80vh; overflow: auto; background: #fff;
      color: #111827; border-radius: 14px; padding: 20px; box-shadow: 0 20px 50px rgba(0,0,0,.35); }
    .naf-modal-title { margin: 0 0 6px; font-size: 17px; font-weight: 700; }
    .naf-modal-title.bad { color: #991b1b; }
    .naf-modal-title.ok { color: #166534; }
    .naf-modal-summary { margin: 0 0 12px; font-size: 13px; color: #374151; }
    .naf-modal-fails { margin: 0 0 12px; padding: 0; list-style: none; font-size: 12px; display: flex; flex-direction: column; gap: 6px; }
    .naf-modal-fails li { border-left: 3px solid #dc2626; padding: 6px 8px; background: #fef2f2; border-radius: 4px; }
    .naf-modal-fails .t { color: #111827; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .naf-modal-fails .m { color: #6b7280; }
    .naf-modal-actions { display: flex; justify-content: flex-end; gap: 8px; }
    .naf-modal-actions button { padding: 7px 14px; border-radius: 8px; border: 1px solid #d1d5db; background: #fff;
      cursor: pointer; font-size: 13px; }
    .naf-modal-actions .primary { background: #2563eb; border-color: #2563eb; color: #fff; }
  `;

  function show(state) {
    const items = (state && state.items) || [];
    const done = items.filter((i) => i.status === "done").length;
    const failed = items.filter((i) => i.status === "failed");
    const pending = items.filter((i) => i.status === "pending" || i.status === "running").length;
    const type = state?.status;

    let title = "Antrean selesai";
    let cls = "ok";
    if (type === "stopped") { title = "Antrean dihentikan"; cls = ""; }
    if (type === "error" || failed.length) {
      title = failed.length ? `Selesai dengan ${failed.length} gagal` : "Antrean berhenti karena error";
      cls = "bad";
    }

    el.title.textContent = title;
    el.title.className = `naf-modal-title ${cls}`;
    el.summary.textContent = `${done} berhasil · ${failed.length} gagal · ${pending} belum dijalankan`;

    el.fails.innerHTML = "";
    failed.slice(0, 10).forEach((item) => {
      const li = document.createElement("li");
      const t = document.createElement("div");
      t.className = "t";
      t.textContent = item.text;
      const m = document.createElement("div");
      m.className = "m";
      m.textContent = item.message || "Tidak ada keterangan.";
      li.append(t, m);
      el.fails.appendChild(li);
    });
    setOpen(true);
  }

  // Host full-layar ikut disembunyikan saat tertutup, supaya tidak memblokir klik ke halaman Flow.
  function setOpen(open) {
    el.backdrop.hidden = !open;
    if (panel) panel.host.style.display = open ? "" : "none";
  }

  function init() {
    panel = UI.mount({
      id: "naf-modal-root",
      style: CSS,
      html: `<div class="naf-backdrop" hidden>
        <div class="naf-modal" role="dialog" aria-modal="true">
          <h2 class="naf-modal-title"></h2>
          <p class="naf-modal-summary"></p>
          <ul class="naf-modal-fails"></ul>
          <div class="naf-modal-actions">
            <button class="naf-close">Tutup</button>
            <button class="primary naf-queue">Lihat Antrean</button>
          </div>
        </div>
      </div>`,
    });
    panel.host.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:none;";
    const q = (s) => panel.root.querySelector(s);
    el = {
      backdrop: q(".naf-backdrop"),
      title: q(".naf-modal-title"),
      summary: q(".naf-modal-summary"),
      fails: q(".naf-modal-fails"),
    };
    q(".naf-close").addEventListener("click", () => setOpen(false));
    q(".naf-queue").addEventListener("click", () => {
      setOpen(false);
      Card.toggle(true);
      Card.switchTab("queue");
    });
    el.backdrop.addEventListener("click", (e) => {
      if (e.target === el.backdrop) setOpen(false);
    });

    window.addEventListener("naf:event", (e) => {
      const t = e.detail?.type;
      if (t === "completed" || t === "stopped" || t === "error") show(e.detail.state);
    });
  }

  return { init };
})();
