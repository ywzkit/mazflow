// Content script (classic). SEMUA selector DOM Flow ada di sini. Kalau Flow berubah, perbaiki di file ini saja.
// Sumber: dump DOM Flow (prompt box, settings, grid hasil, error tile, menu klik kanan, panel asset).
const Selectors = {
  // Prompt box & generate
  promptBox: 'div[role="textbox"][aria-label="What do you want to create?"]',
  startBtn: 'button[aria-label="Start generation"]',
  settingsBtn: 'button[aria-label="Settings trigger"]',
  modeGroup: 'flow-toggles[aria-label="Mode"]',
  modeRadio: 'button[role="radio"]',
  toggleText: ".toggle-text",
  alert: '[role="alert"]',

  // Grid hasil
  viewport: "cdk-virtual-scroll-viewport",
  tiles: "flow-image-tile, flow-video-tile",
  tileContainer: "flow-grid-tile-container",
  pending: "flow-pending-tile",
  error: "flow-error-tile",
  errorTitle: ".error-title",
  errorSubtitle: ".error-subtitle",
  retryBtn: 'button[aria-label="Retry"]',
  mediaId: "[data-media-id]",

  // Menu klik kanan -> Download -> kualitas
  menuItem: "flow-menu-item button[mat-menu-item]",
  menuLabel: ".item-text .label",

  // Referensi (ingredient) & panel asset
  addBtn: 'button[aria-label="Add ingredients to the prompt box"]',
  chip: "flow-image-ingredient-chip",
  assetItem: "flow-add-menu-asset-item",
  assetTitle: ".asset-title",
  assetSubtitle: ".type-subtitle",
  searchInput: 'input[aria-label="Search assets"]',
};

// Pengecekan kesehatan DOM: kembalikan daftar nama selector yang tidak ditemukan di halaman.
const Health = {
  missing(names) {
    return names.filter((name) => !document.querySelector(Selectors[name]));
  },
};
