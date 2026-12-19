// Content script. Inject UI ke halaman web lewat Shadow DOM supaya CSS tidak bentrok. Tanpa chrome.*.
// UI.mount({ id, html, css: [url...], style }) -> { host, root, destroy }
// URL css diberikan oleh content.js (chrome.runtime.getURL), file harus ada di web_accessible_resources.
const UI = {
  mount({ id, html, css = [], style = "" }) {
    document.getElementById(id)?.remove();

    const host = document.createElement("div");
    host.id = id;
    host.style.cssText =
      "all:initial;position:fixed;top:16px;right:16px;z-index:2147483647;";
    const root = host.attachShadow({ mode: "open" });

    for (const href of css) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      root.appendChild(link);
    }
    if (style) {
      const s = document.createElement("style");
      s.textContent = style;
      root.appendChild(s);
    }

    const wrap = document.createElement("div");
    wrap.innerHTML = html;
    root.appendChild(wrap);

    document.documentElement.appendChild(host);
    return { host, root, destroy: () => host.remove() };
  },
};
