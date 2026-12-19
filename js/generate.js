// Content script (classic). Generate untuk DOM Flow terbaru: pilih mode lewat toggle Image/Video,
// lalu klik tombol "Start generation". Fallback: klik tepercaya lewat CDP (background).
const Generate = (() => {
  const SEL = {
    startBtn: Selectors.startBtn,
    settingsBtn: Selectors.settingsBtn,
    modeGroup: Selectors.modeGroup,
  };

  const isReady = (btn) =>
    !!btn && Dom.isVisible(btn) && !btn.disabled && btn.getAttribute("aria-disabled") !== "true";

  function findStartButton() {
    return Array.from(document.querySelectorAll(SEL.startBtn)).find(isReady) || null;
  }

  function findModeRadio(mode) {
    const label = mode === "image" ? "Image" : "Video";
    for (const group of document.querySelectorAll(SEL.modeGroup)) {
      for (const radio of group.querySelectorAll(Selectors.modeRadio)) {
        const text = radio.querySelector(Selectors.toggleText)?.textContent.trim();
        if (text === label) return radio;
      }
    }
    return null;
  }

  // Pastikan mode yang dipilih sesuai toggle di panel settings.
  async function setMode(mode) {
    let radio = findModeRadio(mode);
    let openedSettings = false;
    if (!radio) {
      const trigger = document.querySelector(SEL.settingsBtn);
      if (trigger) {
        trigger.click();
        openedSettings = true;
        await Dom.sleep(500);
        radio = findModeRadio(mode);
      }
    }
    if (!radio) throw new Error(`Toggle mode ${mode} tidak ditemukan di panel settings Flow.`);
    if (radio.getAttribute("aria-checked") !== "true") {
      radio.click();
      await Dom.sleep(300);
    }
    if (openedSettings) {
      Dom.dispatchEscape();
      await Dom.sleep(300);
    }
  }

  async function waitForStartButton(timeoutMs) {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      Queue.assertNotStopped();
      const btn = findStartButton();
      if (btn) return btn;
      await Dom.sleep(150);
    }
    return null;
  }

  // Sudah mulai? (busy, hasil baru, atau tombol Start hilang/disabled)
  function startLooksStarted(before) {
    if (Results.pageShowsGenerationBusy()) return true;
    if (Results.getResultTiles().length > before.count) return true;
    return false;
  }

  async function startGeneration(mode, before) {
    await setMode(mode);
    const btn = await waitForStartButton(7000);
    if (!btn) throw new Error('Tombol "Start generation" tidak ditemukan/aktif.');

    Dom.clickWithoutScroll(btn);
    await Dom.sleep(1500);
    if (startLooksStarted(before)) return;

    // Fallback: klik tepercaya lewat chrome.debugger (background).
    const res = await Bridge.call("image:cdp-generate");
    if (!res.success) throw new Error(`Generate belum terpicu: ${res.error}`);
    await Dom.sleep(900);
    if (!startLooksStarted(before)) {
      throw new Error("Generate belum terpicu setelah klik DOM dan klik CDP.");
    }
  }

  return { setMode, waitForStartButton, findStartButton, startGeneration };
})();
