// Content script (classic). MazFlow UI: tombol ⚡ (bisa digeser) dan card dengan tab Kontrol, Antrean, Log.
// Tanpa chrome.* (storage lewat Bridge). Dibangun di atas UI.mount (ui.js).
const Card = {
  panel: null,
  el: {},
  open: false,
  tab: "control",
  unread: 0,
  fabPos: null,
  dragged: false,
  stopSince: 0,
  forceTimer: null,
  pendingPrompts: null,
  FAB: 52,
  CARD_W: 340,

  CSS: `
    :host { all: initial; }
    * { box-sizing: border-box; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
    .naf-fab { position: fixed; left: 0; top: 0; width: 52px; height: 52px; border-radius: 50%; border: none;
      background: #2563eb; color: #fff; font-size: 22px; cursor: grab; touch-action: none; user-select: none;
      box-shadow: 0 6px 18px rgba(0,0,0,.25); }
    .naf-fab:active { cursor: grabbing; }
    .naf-dot { position: absolute; top: 4px; right: 4px; width: 11px; height: 11px; border-radius: 50%;
      background: #9ca3af; border: 2px solid #fff; }
    .naf-fab.running .naf-dot { background: #22c55e; }
    .naf-card { position: fixed; left: 0; top: 0; width: 340px; max-height: 80vh; display: none; flex-direction: column;
      background: #fff; color: #111827; border-radius: 12px; font-size: 13px;
      box-shadow: 0 12px 32px rgba(0,0,0,.25); overflow: hidden; }
    .naf-card.open { display: flex; }
    .naf-head { display: flex; align-items: center; justify-content: space-between; padding: 10px 12px 0; }
    .naf-title { margin: 0; font-size: 14px; font-weight: 600; }
    .naf-close { background: none; border: none; cursor: pointer; color: #6b7280; padding: 2px; display: flex; }
    .naf-tabs { display: flex; gap: 4px; padding: 8px 12px 0; border-bottom: 1px solid #e5e7eb; }
    .naf-tab { flex: 1; padding: 6px 0; background: none; border: none; border-bottom: 2px solid transparent;
      color: #6b7280; cursor: pointer; font-size: 13px; }
    .naf-tab.on { color: #2563eb; border-bottom-color: #2563eb; font-weight: 600; }
    .naf-pane { display: none; flex-direction: column; gap: 6px; padding: 10px 12px; overflow: auto; }
    .naf-pane.on { display: flex; }
    .naf-label { font-size: 12px; color: #374151; }
    .naf-hint { color: #6b7280; }
    .naf-pane select, .naf-pane input, .naf-pane textarea { width: 100%; padding: 6px 8px; border: 1px solid #d1d5db;
      border-radius: 6px; font-size: 13px; background: #fff; color: #111827; }
    .naf-pane textarea { resize: vertical; font-family: ui-monospace, Consolas, monospace; }
    .naf-btn { width: 100%; padding: 6px 10px; border-radius: 6px; border: 1px solid #d1d5db; background: #fff;
      color: #111827; cursor: pointer; font-size: 12px; }
    .naf-btn:disabled { opacity: .5; cursor: default; }
    .naf-start { width: 100%; padding: 7px 10px; border-radius: 6px; border: 1px solid #2563eb; background: #2563eb;
      color: #fff; cursor: pointer; font-size: 13px; }
    .naf-start.stop { background: #dc2626; border-color: #dc2626; }
    .naf-start:disabled { opacity: .6; cursor: default; }
    .naf-ref { display: flex; flex-direction: column; gap: 4px; padding: 6px; border: 1px dashed #d1d5db; border-radius: 6px; }
    .naf-row { display: flex; gap: 6px; }
    .naf-row > * { flex: 1; }
    .naf-badge { font-size: 11px; color: #374151; background: #e5e7eb; border-radius: 999px; padding: 2px 8px; align-self: flex-end; }
    .naf-status { margin: 0; color: #374151; }
    .naf-status.error { color: #dc2626; }
    .naf-banner { padding: 8px; border-radius: 6px; background: #fef3c7; color: #92400e; font-size: 12px; }
    .naf-preview { padding: 8px; border-radius: 6px; background: #eff6ff; font-size: 12px; }
    .naf-preview ul { margin: 4px 0; padding-left: 16px; }
    .naf-table { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
    .naf-item { display: flex; align-items: center; gap: 6px; padding: 6px; border: 1px solid #e5e7eb; border-radius: 6px; font-size: 12px; }
    .naf-item-text { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .naf-st { font-size: 11px; border-radius: 999px; padding: 2px 6px; background: #e5e7eb; color: #374151; white-space: nowrap; }
    .naf-st.running { background: #dbeafe; color: #1d4ed8; }
    .naf-st.done { background: #dcfce7; color: #166534; }
    .naf-st.failed { background: #fee2e2; color: #991b1b; }
    .naf-item .naf-btn { width: auto; padding: 3px 6px; }
    .naf-log-tools { display: flex; justify-content: space-between; align-items: center; font-size: 12px; color: #6b7280; }
    .naf-clear { background: none; border: 1px solid #d1d5db; border-radius: 6px; padding: 2px 8px; cursor: pointer; font-size: 12px; }
    .naf-log { list-style: none; margin: 0; padding: 0; max-height: 300px; overflow: auto; font-size: 12px; }
    .naf-log li { padding: 3px 0; border-bottom: 1px solid #f3f4f6; color: #374151; }
  `,

  HTML: `
    <div class="naf-card">
      <div class="naf-head">
        <h1 class="naf-title">MazFlow</h1>
        <button class="naf-close" title="Tutup">${Icons.close}</button>
      </div>
      <div class="naf-tabs">
        <button class="naf-tab on" data-tab="control">Kontrol</button>
        <button class="naf-tab" data-tab="queue">Antrean</button>
        <button class="naf-tab" data-tab="log">Log <span class="naf-unread"></span></button>
      </div>

      <div class="naf-pane on" data-pane="control">
        <div class="naf-banner" hidden>
          <div class="naf-banner-text"></div>
          <button class="naf-btn naf-resume">Lanjutkan</button>
        </div>
        <p class="naf-status">Siap.</p>
        <label class="naf-label">Mode</label>
        <select>
          <option value="video">Video</option>
          <option value="image">Image</option>
        </select>
        <label class="naf-label">Folder download</label>
        <input type="text" placeholder="Hasil Flow" autocomplete="off">
        <div class="naf-ref">
          <label class="naf-label"><input type="checkbox" class="ref-on"> Pakai referensi gambar</label>
          <input type="text" class="ref-name" placeholder="Nama asset (kosong = gambar terbaru)">
          <button class="naf-btn naf-upload">Upload referensi baru</button>
        </div>
        <div class="naf-row">
          <button class="naf-btn naf-import">Impor .txt / .csv</button>
          <input type="file" class="naf-file" accept=".txt,.csv" hidden>
        </div>
        <div class="naf-preview" hidden></div>
        <label class="naf-label">Prompt <span class="naf-hint">(1 baris = 1 prompt)</span></label>
        <textarea rows="7" placeholder="Prompt 1&#10;Prompt 2"></textarea>
        <span class="naf-badge">0 prompt</span>
        <button class="naf-start">Start</button>
      </div>

      <div class="naf-pane" data-pane="queue">
        <ul class="naf-table"></ul>
      </div>

      <div class="naf-pane" data-pane="log">
        <div class="naf-log-tools">
          <span>Riwayat terbaru di atas</span>
          <button class="naf-clear">Bersihkan</button>
        </div>
        <ul class="naf-log"></ul>
      </div>
    </div>
    <button class="naf-fab" title="MazFlow (geser untuk memindahkan)">⚡<span class="naf-dot"></span></button>`,

  async mount() {
    this.panel = UI.mount({ id: "naf-root", html: this.HTML, style: this.CSS });
    const { host, root } = this.panel;
    host.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;z-index:2147483647;";

    const q = (s) => root.querySelector(s);
    this.el = {
      fab: q(".naf-fab"),
      card: q(".naf-card"),
      close: q(".naf-close"),
      tabs: root.querySelectorAll(".naf-tab"),
      panes: root.querySelectorAll(".naf-pane"),
      unread: q(".naf-unread"),
      status: q(".naf-status"),
      banner: q(".naf-banner"),
      bannerText: q(".naf-banner-text"),
      resume: q(".naf-resume"),
      mode: q("select"),
      folder: q('input[type="text"]:not(.ref-name)'),
      refOn: q(".ref-on"),
      refName: q(".ref-name"),
      upload: q(".naf-upload"),
      importBtn: q(".naf-import"),
      file: q(".naf-file"),
      preview: q(".naf-preview"),
      prompt: q("textarea"),
      count: q(".naf-badge"),
      start: q(".naf-start"),
      table: q(".naf-table"),
      log: q(".naf-log"),
      clear: q(".naf-clear"),
    };

    this.bindFab();
    this.el.close.addEventListener("click", () => this.toggle(false));
    this.el.tabs.forEach((t) => t.addEventListener("click", () => this.switchTab(t.dataset.tab)));
    this.el.clear.addEventListener("click", () => { this.el.log.innerHTML = ""; this.unread = 0; this.updateUnread(); });
    this.el.start.addEventListener("click", () => this.onStart());
    this.el.resume.addEventListener("click", () => this.onResume());
    this.el.importBtn.addEventListener("click", () => this.el.file.click());
    this.el.file.addEventListener("change", () => this.onFilePicked());
    this.el.prompt.addEventListener("input", () => {
      this.updateCount();
      Bridge.set("autoFlowPromptDraft", this.el.prompt.value);
    });
    this.el.folder.addEventListener("input", () => Bridge.set("downloadFolder", this.el.folder.value.trim()));
    this.el.mode.addEventListener("change", () => Bridge.set("autoFlowMode", this.el.mode.value));
    this.el.refOn.addEventListener("change", () => Bridge.set("refEnabled", this.el.refOn.checked));
    this.el.refName.addEventListener("input", () => Bridge.set("refName", this.el.refName.value.trim()));
    this.el.upload.addEventListener("click", () => this.onUpload());

    window.addEventListener("naf:event", (e) => this.onEngineEvent(e.detail));
    window.addEventListener("resize", () => this.setFabPos(this.fabPos?.x ?? 0, this.fabPos?.y ?? 0));
    await this.restore();
  },

  // ---------- posisi & visibilitas floating icon ----------
  clampFab(x, y) {
    return {
      x: Math.min(Math.max(0, x), window.innerWidth - this.FAB),
      y: Math.min(Math.max(0, y), window.innerHeight - this.FAB),
    };
  },

  setFabPos(x, y) {
    this.fabPos = this.clampFab(x, y);
    this.el.fab.style.left = this.fabPos.x + "px";
    this.el.fab.style.top = this.fabPos.y + "px";
    if (this.open) this.placeCard();
  },

  setVisible(visible) {
    if (!this.panel) return;
    this.panel.host.style.display = visible ? "" : "none";
    if (!visible) this.toggle(false);
  },

  bindFab() {
    const fab = this.el.fab;
    let sx = 0, sy = 0, ox = 0, oy = 0, down = false, moved = false;

    fab.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      down = true;
      moved = false;
      sx = e.clientX; sy = e.clientY;
      ox = this.fabPos?.x ?? 0; oy = this.fabPos?.y ?? 0;
      fab.setPointerCapture(e.pointerId);
    });
    fab.addEventListener("pointermove", (e) => {
      if (!down) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.hypot(dx, dy) < 5) return; // ambang kecil supaya klik tetap terbaca
      moved = true;
      this.setFabPos(ox + dx, oy + dy);
    });
    fab.addEventListener("pointerup", () => {
      if (!down) return;
      down = false;
      if (moved) {
        this.dragged = true;
        Bridge.set("fabPos", this.fabPos);
      }
    });
    fab.addEventListener("click", () => {
      if (this.dragged) { this.dragged = false; return; } // klik setelah geser diabaikan
      this.toggle();
    });
  },

  // Card diletakkan di atas (atau bawah jika mepet atas) icon, tetap di dalam viewport.
  placeCard() {
    const f = this.el.fab.getBoundingClientRect();
    const c = this.el.card;
    const h = c.offsetHeight || 360;
    const w = this.CARD_W;
    const left = Math.min(Math.max(8, f.right - w), window.innerWidth - w - 8);
    let top = f.top - h - 12;
    if (top < 8) top = Math.min(f.bottom + 12, window.innerHeight - h - 8);
    c.style.left = left + "px";
    c.style.top = Math.max(8, top) + "px";
  },

  toggle(force) {
    this.open = typeof force === "boolean" ? force : !this.open;
    this.el.card.classList.toggle("open", this.open);
    if (this.open) {
      this.placeCard();
      if (this.tab === "log") this.markRead();
    }
  },

  switchTab(name) {
    this.tab = name;
    this.el.tabs.forEach((t) => t.classList.toggle("on", t.dataset.tab === name));
    this.el.panes.forEach((p) => p.classList.toggle("on", p.dataset.pane === name));
    if (name === "log") this.markRead();
    if (name === "queue") this.renderTable();
  },

  // ---------- restore & simpan ----------
  async restore() {
    const saved = await Bridge.get("fabPos", null);
    this.setFabPos(saved?.x ?? window.innerWidth - 72, saved?.y ?? window.innerHeight - 72);
    this.setVisible((await Bridge.get("fabVisible", true)) !== false);
    this.el.folder.value = await Bridge.get("downloadFolder", "");
    this.el.prompt.value = await Bridge.get("autoFlowPromptDraft", "");
    this.el.mode.value = (await Bridge.get("autoFlowMode", "video")) === "image" ? "image" : "video";
    this.el.refOn.checked = !!(await Bridge.get("refEnabled", false));
    this.el.refName.value = await Bridge.get("refName", "");
    this.updateCount();
    this.applyState(Queue.getState());
    this.checkResumable(await Bridge.get("autoFlowQueueState", null));
  },

  // Sesi sebelumnya belum selesai (misalnya tab di-reload): tawarkan lanjutkan.
  checkResumable(saved) {
    if (!saved || Queue.getState().running || Queue.alive) return;
    const left = (saved.items || []).filter((i) => i.status !== "done");
    if (!left.length || saved.status === "completed") return;
    this.pendingPrompts = left;
    this.el.bannerText.textContent = `Ada ${left.length} prompt belum selesai dari sesi sebelumnya.`;
    this.el.banner.hidden = false;
  },

  onResume() {
    if (!this.pendingPrompts) return;
    const saved = this.pendingPrompts;
    const res = Queue.start(saved.map((i) => i.text), this.el.mode.value, this.referenceOrNull());
    if (!res.success) return this.addLog(`❌ ${res.error}`);
    this.pendingPrompts = null;
    this.el.banner.hidden = true;
    this.renderRunning(true, false);
    this.addLog(`🟢 Melanjutkan ${res.total} prompt.`);
  },

  // ---------- helper ----------
  parsePrompts() {
    return this.el.prompt.value.split(/\r?\n/).map((p) => p.trim()).filter(Boolean);
  },

  updateCount() {
    this.el.count.textContent = `${this.parsePrompts().length} prompt`;
  },

  setStatus(text, isError = false) {
    this.el.status.textContent = text;
    this.el.status.classList.toggle("error", isError);
  },

  referenceOrNull() {
    return this.el.refOn.checked ? { name: this.el.refName.value.trim() } : null;
  },

  // ---------- impor file ----------
  async onFilePicked() {
    const file = this.el.file.files && this.el.file.files[0];
    this.el.file.value = "";
    if (!file) return;
    const text = await file.text();
    const prompts = /\.csv$/i.test(file.name) ? parseCsvPrompts(text) : parseTxtPrompts(text);
    if (!prompts.length) return this.setStatus("File tidak berisi prompt.", true);
    this.el.preview.hidden = false;
    this.el.preview.innerHTML = "";
    const title = document.createElement("div");
    title.textContent = `${prompts.length} prompt ditemukan dari ${file.name}. Contoh:`;
    const list = document.createElement("ul");
    prompts.slice(0, 5).forEach((p) => {
      const li = document.createElement("li");
      li.textContent = p.length > 90 ? p.slice(0, 90) + "…" : p;
      list.appendChild(li);
    });
    const row = document.createElement("div");
    row.className = "naf-row";
    const use = document.createElement("button");
    use.className = "naf-btn";
    use.textContent = "Pakai";
    use.addEventListener("click", () => {
      this.el.prompt.value = prompts.join("\n");
      this.updateCount();
      Bridge.set("autoFlowPromptDraft", this.el.prompt.value);
      this.el.preview.hidden = true;
    });
    const cancel = document.createElement("button");
    cancel.className = "naf-btn";
    cancel.textContent = "Batal";
    cancel.addEventListener("click", () => { this.el.preview.hidden = true; });
    row.append(use, cancel);
    this.el.preview.append(title, list, row);
  },

  // ---------- tabel antrean ----------
  renderTable() {
    const items = Queue.getState().items || [];
    const busy = !!Queue.getState().running;
    this.el.table.innerHTML = "";
    if (!items.length) {
      const empty = document.createElement("li");
      empty.className = "naf-hint";
      empty.textContent = "Belum ada antrean.";
      this.el.table.appendChild(empty);
      return;
    }
    const label = { pending: "Menunggu", running: "Berjalan", done: "Selesai", failed: "Gagal" };
    items.forEach((item, index) => {
      const li = document.createElement("li");
      li.className = "naf-item";
      li.innerHTML = `<span class="naf-item-text"></span><span class="naf-st"></span>`;
      li.querySelector(".naf-item-text").textContent = `${index + 1}. ${item.text}`;
      li.querySelector(".naf-item-text").title = item.message || item.text;
      const st = li.querySelector(".naf-st");
      st.textContent = label[item.status] || item.status;
      st.classList.add(item.status);
      if (item.status === "failed" && !busy) {
        const btn = document.createElement("button");
        btn.className = "naf-btn";
        btn.textContent = "Ulangi";
        btn.addEventListener("click", () => this.retryItem(item));
        li.appendChild(btn);
      }
      this.el.table.appendChild(li);
    });
  },

  retryItem(item) {
    const res = Queue.start([item.text], this.el.mode.value, this.referenceOrNull());
    if (!res.success) return this.addLog(`❌ ${res.error}`);
    this.renderRunning(true, false);
    this.addLog("🔁 Mengulang 1 prompt yang gagal.");
  },

  // ---------- log ----------
  addLog(text) {
    const li = document.createElement("li");
    li.textContent = `[${new Date().toLocaleTimeString("id-ID", { hour12: false })}] ${text}`;
    this.el.log.prepend(li);
    while (this.el.log.children.length > 200) this.el.log.lastChild.remove();
    if (this.tab !== "log" || !this.open) {
      this.unread += 1;
      this.updateUnread();
    }
  },

  markRead() {
    this.unread = 0;
    this.updateUnread();
  },

  updateUnread() {
    this.el.unread.textContent = this.unread > 0 ? `(${this.unread})` : "";
  },

  // ---------- kontrol ----------
  // Saat berhenti: "Menghentikan..." dulu. Jika belum selesai >4 detik, tombol berubah jadi "Hentikan paksa" (aktif).
  renderRunning(running, stopping = false) {
    this.el.fab.classList.toggle("running", running);
    this.el.start.classList.toggle("stop", running);
    if (!running) {
      this.el.start.textContent = "Start";
      this.el.start.disabled = false;
      return;
    }
    if (!stopping) {
      this.el.start.textContent = "Stop";
      this.el.start.disabled = false;
      return;
    }
    const stuck = this.stopSince && Date.now() - this.stopSince > 4000;
    this.el.start.textContent = stuck ? "Hentikan paksa" : "Menghentikan...";
    this.el.start.disabled = false;
    if (!stuck) {
      clearTimeout(this.forceTimer);
      this.forceTimer = setTimeout(() => this.applyState(Queue.getState()), 4100);
    }
  },

  applyState(s) {
    if (!s) return;
    const total = (s.prompts || []).length;
    const done = Number(s.completed || 0);
    const stopping = !!(s.running && s.stopRequested);
    if (stopping && !this.stopSince) this.stopSince = Date.now();
    if (!stopping) this.stopSince = 0;
    this.renderRunning(!!s.running, stopping);
    if (s.running) this.setStatus(`${s.lastMessage || "Berjalan..."} (${done}/${total})`);
    else if (s.status === "completed") this.setStatus(`Selesai: ${done}/${total}`);
    else if (s.status === "error") this.setStatus(s.lastError || s.lastMessage || "Error.", true);
    else if (s.status === "stopped") this.setStatus(`Dihentikan: ${done}/${total}`);
    if (total > 0 && !s.running && s.status !== "idle") {
      this.el.prompt.value = (s.prompts || []).slice(done).join("\n");
      this.updateCount();
    }
    if (this.tab === "queue") this.renderTable();
  },

  // Pengecekan DOM sebelum mulai. Kalau ada selector penting yang tidak ketemu, antrean tidak dijalankan.
  healthOk(reference) {
    const need = ["promptBox", "startBtn"];
    if (reference) need.push("addBtn");
    const missing = Health.missing(need);
    if (missing.length) {
      this.setStatus(`Elemen Flow tidak ditemukan: ${missing.join(", ")}. Halaman mungkin belum siap atau Flow berubah.`, true);
      this.addLog(`❌ Cek DOM gagal: ${missing.join(", ")}`);
      return false;
    }
    return true;
  },

  onStart() {
    const state = Queue.getState();
    if (state.running) {
      if (state.stopRequested) {
        // Sudah minta berhenti: tombol ini adalah "Hentikan paksa".
        const forced = Queue.force();
        this.stopSince = 0;
        this.addLog(forced.success ? "⛔ Dihentikan paksa. Langkah macet dibatalkan." : `❌ ${forced.error}`);
        return this.applyState(Queue.getState());
      }
      const res = Queue.stop();
      this.stopSince = Date.now();
      this.addLog(res.success ? "🟠 Berhenti pada titik aman..." : `❌ ${res.error}`);
      return this.applyState(Queue.getState());
    }
    const prompts = this.parsePrompts();
    if (!prompts.length) return this.setStatus("Masukkan minimal 1 prompt.", true);

    const reference = this.referenceOrNull();
    if (!this.healthOk(!!reference)) return;

    this.pendingPrompts = null;
    this.el.banner.hidden = true;
    Bridge.set("downloadFolder", this.el.folder.value.trim());
    Bridge.set("autoFlowPromptDraft", this.el.prompt.value);
    Bridge.set("autoFlowMode", this.el.mode.value);
    Bridge.set("refEnabled", this.el.refOn.checked);
    Bridge.set("refName", this.el.refName.value.trim());

    const res = Queue.start(prompts, this.el.mode.value, reference);
    if (!res.success) {
      this.setStatus(res.error, true);
      return this.addLog(`❌ ${res.error}`);
    }
    this.renderRunning(true, false);
    this.addLog(`🟢 Antrean dimulai (${prompts.length} prompt, mode ${this.el.mode.value}).`);
  },

  // Upload referensi baru: dipanggil langsung dari klik tombol (agar dialog file diizinkan browser).
  async onUpload() {
    if (Queue.getState().running) return this.addLog("❌ Tunggu antrean selesai dulu untuk upload referensi.");
    this.el.upload.disabled = true;
    this.addLog("📎 Pilih file referensi di dialog Flow...");
    try {
      const title = await Reference.uploadAndPick();
      this.el.refOn.checked = true;
      Bridge.set("refEnabled", true);
      this.addLog(`📎 Referensi dipasang: ${title}`);
    } catch (e) {
      this.addLog(`❌ Upload referensi gagal: ${e.message}`);
    } finally {
      this.el.upload.disabled = false;
    }
  },

  onEngineEvent(msg) {
    if (!msg) return;
    if (msg.state) this.applyState(msg.state);
    const icon = {
      "prompt-start": "⌨️", "prompt-done": "✅", completed: "🎉", stopped: "⏹️", error: "❌", stopping: "🟠", step: "•",
    }[msg.type];
    if (icon) this.addLog(`${icon} ${msg.message}`);
  },
};

// ---------- parser impor (fungsi murni) ----------
function parseTxtPrompts(text) {
  return String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
}

// CSV sederhana: mendukung field dengan tanda kutip dan "" di dalamnya.
// Kalau ada header yang berisi "prompt", kolom itu dipakai. Kalau tidak, kolom pertama.
function parseCsvPrompts(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  const src = String(text).replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { field += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i += 1;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += ch;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  if (!rows.length) return [];
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const col = header.indexOf("prompt");
  const body = col >= 0 ? rows.slice(1) : rows;
  const index = col >= 0 ? col : 0;
  return body.map((r) => (r[index] || "").trim()).filter(Boolean);
}
