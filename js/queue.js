// Content script (classic). Engine antrean prompt (logika Nano Auto Flow 1.6.0). Status dikirim lewat event window naf:event.
const RETRY_COOLDOWN_MS = 30000; // jeda sebelum retry tile yang gagal

const Queue = {
  alive: false, // true selama runQueue masih berjalan (termasuk saat stop/force)
  lastProgress: 0, // waktu terakhir ada event dari engine (dipakai watchdog)
  state: {
    running: false,
    stopRequested: false,
    mode: "video",
    prompts: [],
    completed: 0,
    currentIndex: -1,
    currentPrompt: "",
    status: "idle",
    lastMessage: "Siap.",
    lastError: ""
  },
};

(() => {
async function runQueue() {
  const total = Queue.state.prompts.length;
  Queue.alive = true;
  Queue.lastProgress = Date.now();

  // Watchdog: jika tidak ada kemajuan 3 menit, laporkan error (bukan diam).
  const watchdog = setInterval(() => {
    if (!Queue.alive || Queue.state.stopRequested) return;
    if (Date.now() - Queue.lastProgress < 180000) return;
    Queue.state.stopRequested = true;
    Queue.state.status = "error";
    Queue.state.running = false;
    Queue.state.lastError = `Tidak ada kemajuan selama 3 menit pada langkah: ${Queue.state.lastMessage}`;
    setItem(Queue.state.currentIndex, "failed", Queue.state.lastError);
    Queue.state.lastMessage = Queue.state.lastError;
    persistState();
    emit("error", Queue.state.lastError);
  }, 5000);

  try {
    for (let index = 0; index < total; index += 1) {
      if (Queue.state.stopRequested) break;

      const prompt = Queue.state.prompts[index];
      Queue.state.currentIndex = index;
      Queue.state.currentPrompt = prompt;
      Queue.state.status = "processing";
      Queue.state.lastError = "";
      Queue.state.lastMessage = `Memproses prompt ${index + 1}/${total}.`;
      setItem(index, "running");
      await persistState();
      emit("prompt-start", Queue.state.lastMessage, { index, total, prompt });

      await runSinglePrompt(prompt, Queue.state.mode);

      Queue.state.completed = index + 1;
      setItem(index, "done");
      Queue.state.lastMessage = `Prompt ${index + 1}/${total} selesai.`;
      await persistState();
      emit("prompt-done", Queue.state.lastMessage, { index, total, prompt });

      if (Queue.state.stopRequested) break;
    }

    if (Queue.state.stopRequested) {
      Queue.state.status = "stopped";
      Queue.state.lastMessage = `Antrean dihentikan. ${Queue.state.completed}/${total} prompt selesai.`;
      emit("stopped", Queue.state.lastMessage);
    } else {
      Queue.state.status = "completed";
      Queue.state.lastMessage = `Semua ${total} prompt selesai.`;
      emit("completed", Queue.state.lastMessage);
    }
  } catch (error) {
    if (error instanceof QueueStoppedError) {
      Queue.state.status = "stopped";
      Queue.state.lastError = "";
      Queue.state.lastMessage = `Antrean dihentikan. ${Queue.state.completed}/${total} prompt selesai.`;
      emit("stopped", Queue.state.lastMessage);
    } else {
      setItem(Queue.state.currentIndex, "failed", Dom.toErrorMessage(error));
      Queue.state.status = "error";
      Queue.state.lastError = Dom.toErrorMessage(error);
      Queue.state.lastMessage = Queue.state.lastError;
      emit("error", Queue.state.lastError);
      console.error("[MazFlow]", error);
    }
  } finally {
    clearInterval(watchdog);
    Queue.alive = false;
    Queue.state.running = false;
    Queue.state.stopRequested = false;
    Queue.state.currentPrompt = "";
    await persistState();
    // Event terakhir setelah running = false. Card merender ulang dari state ini (tombol kembali ke Start).
    emit("idle", Queue.state.lastMessage);
  }
}

async function runSinglePrompt(prompt, mode) {
  assertNotStopped();

  // Referensi: dipasang sekali (chip tetap ada), dipasang ulang bila chip hilang.
  if (Queue.state.reference) {
    updateStatus("reference", "Memastikan referensi gambar terpasang...");
    await Reference.ensure(Queue.state.reference.name || "");
    assertNotStopped();
  }

  // Kunci composer yang sama untuk semua prompt (lihat composer.js).
  const textbox = await Composer.waitForStablePromptBox(15000);
  const snapshot = await Results.snapshotResults();

  updateStatus("typing", "Mengetik prompt ke composer...");
  await Composer.setTextboxContentHybrid(textbox, prompt, mode);
  await Dom.sleep(Config.AFTER_TYPING_MS);
  assertNotStopped();

  updateStatus("generate", `Mode ${mode}: memilih mode lalu klik Start generation...`);
  await Generate.startGeneration(mode, snapshot);
  await Dom.sleep(Config.AFTER_GENERATE_CLICK_MS);
  assertNotStopped();

  updateStatus("waiting", "Menunggu hasil generate selesai...");
  let keys;
  try {
    keys = await Results.waitForNewResults(snapshot, Config.GENERATION_TIMEOUT_MS);
  } catch (error) {
    if (!error.flowFailed) throw error;
    // Gagal pertama: tunggu sebentar lalu coba sekali lewat tombol Retry di tile.
    updateStatus("retry", `${error.flowMessage}. Mencoba ulang sekali setelah jeda...`);
    emit("step", `Flow menolak generate: ${error.flowMessage}`);
    await Dom.sleep(RETRY_COOLDOWN_MS);
    assertNotStopped();

    const retried = await Results.retryFailed(error.tile);
    if (!retried) {
      throw new Error(`${error.flowMessage}. Tombol Retry tidak ditemukan, antrean dihentikan.`);
    }
    updateStatus("waiting", "Retry dikirim. Menunggu hasil...");
    const retrySnapshot = { ...snapshot, errors: document.querySelectorAll("flow-error-tile").length };
    try {
      keys = await Results.waitForNewResults(retrySnapshot, Config.GENERATION_TIMEOUT_MS);
    } catch (second) {
      if (!second.flowFailed) throw second;
      // Gagal lagi: hentikan antrean. Prompt berikutnya tidak dijalankan.
      throw new Error(`${second.flowMessage}. Retry juga gagal, antrean dihentikan. Prompt yang belum dijalankan tetap tersimpan.`);
    }
  }
  assertNotStopped();

  updateStatus("downloading", `Mengunduh ${keys.length} hasil dengan kualitas tertinggi...`);
  const baseName = fileBaseName(prompt, Queue.state.currentIndex + 1);
  const saved = await Results.downloadResults(keys, baseName);
  updateStatus("saved", `${saved} hasil diunduh.`);
}

function fileBaseName(prompt, number) {
  const clean = String(prompt).replace(/[\\/:*?"<>|]/g, "").replace(/\s+/g, "_").slice(0, 40);
  return `MazFlow_${String(number).padStart(3, "0")}_${clean || "prompt"}`;
}

function updateStatus(status, message) {
  Queue.state.status = status;
  Queue.state.lastMessage = message;
  persistState();
  emit("step", message);
}

function assertNotStopped() {
  if (Queue.state.stopRequested) {
    throw new QueueStoppedError();
  }
}

class QueueStoppedError extends Error {
  constructor() {
    super("Antrean dihentikan oleh pengguna.");
    this.name = "QueueStoppedError";
  }
}

// Status per prompt (ditampilkan di tab Antrean).
function setItem(index, status, message = "") {
  const item = Queue.state.items && Queue.state.items[index];
  if (!item) return;
  item.status = status;
  item.message = message;
  persistState();
  if (status === "failed") emit("item-failed", message, { index, text: item.text, message });
}

function publicState() {
  return {
    running: Queue.state.running,
    stopRequested: Queue.state.stopRequested,
    mode: Queue.state.mode,
    prompts: Queue.state.prompts,
    completed: Queue.state.completed,
    currentIndex: Queue.state.currentIndex,
    currentPrompt: Queue.state.currentPrompt,
    status: Queue.state.status,
    lastMessage: Queue.state.lastMessage,
    lastError: Queue.state.lastError,
    reference: Queue.state.reference,
    items: Queue.state.items || [],
  };
}

async function persistState() {
  try {
    await Bridge.set("autoFlowQueueState", Queue.publicState());
  } catch (_) {}
}

function emit(type, message, extra = {}) {
  Queue.lastProgress = Date.now();
  const payload = {
    action: "AUTO_FLOW_EVENT",
    type,
    message,
    state: publicState(),
    ...extra
  };

  try {
    window.dispatchEvent(new CustomEvent("naf:event", { detail: payload }));
  } catch (_) {}
}

// --- API untuk card (UI) ---
function start(prompts, mode, reference = null) {
  if (Queue.state.running) return { success: false, error: "Antrean masih berjalan." };
  if (Queue.alive) return { success: false, error: "Proses sebelumnya belum selesai berhenti. Tunggu beberapa detik lalu coba lagi." };
  const list = (Array.isArray(prompts) ? prompts : []).map((p) => String(p).trim()).filter(Boolean);
  if (list.length === 0) return { success: false, error: "Tidak ada prompt yang dapat dijalankan." };
  Composer.state.promptBox = null;
  Composer.state.composer = null;
  Queue.state = {
    running: true, stopRequested: false, mode: mode === "image" ? "image" : "video",
    prompts: list, completed: 0, currentIndex: -1, currentPrompt: "", status: "starting",
    lastMessage: "Antrean dimulai.", lastError: "", reference: reference || null,
    items: list.map((text) => ({ text, status: "pending", message: "" })),
  };
  persistState();
  void runQueue();
  return { success: true, total: list.length };
}

function stop() {
  if (!Queue.state.running) return { success: false, error: "Tidak ada antrean yang berjalan." };
  Queue.state.stopRequested = true;
  Queue.state.status = "stopping";
  Queue.state.lastMessage = "Permintaan berhenti diterima. Proses akan berhenti pada titik aman berikutnya.";
  persistState();
  emit("stopping", Queue.state.lastMessage);
  return { success: true };
}

function force() {
  if (!Queue.state.running) return { success: false, error: "Tidak ada antrean yang berjalan." };
  Queue.state.stopRequested = true;
  Queue.state.running = false;
  Queue.state.status = "stopped";
  Queue.state.lastMessage = "Dihentikan paksa. Langkah yang macet dibatalkan.";
  persistState();
  emit("stopped", Queue.state.lastMessage);
  return { success: true };
}

function getState() {
  return publicState();
}


  Object.assign(Queue, { runQueue, runSinglePrompt, updateStatus, assertNotStopped, publicState, persistState, emit, start, stop, force, getState });
})();
