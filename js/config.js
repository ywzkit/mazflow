// Content script (classic). Konstanta timing & timeout engine. Tanpa chrome.*.
const Config = Object.freeze({
  TYPE_MIN_MS: 22,
  TYPE_MAX_MS: 55,
  IMAGE_TYPE_MIN_MS: 8,
  IMAGE_TYPE_MAX_MS: 16,
  AFTER_TYPING_MS: 650,
  AFTER_GENERATE_CLICK_MS: 3200, // user requested minimum 3 seconds
  GENERATION_TIMEOUT_MS: 15 * 60 * 1000,
  RESULT_STABLE_MS: 2500,
  VIEWER_TIMEOUT_MS: 20000,
  DOWNLOAD_MENU_TIMEOUT_MS: 5000,
  AFTER_DOWNLOAD_MS: 2500,
  AFTER_BACK_MS: 1400
});
