(() => {
  "use strict";

  const badge = document.getElementById("connectionBadge");
  const text = document.getElementById("connectionText");
  const update = document.getElementById("updateBtn");
  const developers = document.getElementById("developersBtn");
  const developerDialog = document.getElementById("developerDialog");
  const closeDevelopers = document.getElementById("closeDevelopers");

  function renderConnection() {
    const online = navigator.onLine;
    badge?.classList.toggle("offline", !online);
    if (text) text.textContent = online ? "Offline-ready" : "Offline mode";
    badge?.setAttribute("title", online
      ? "Core checks run locally; internet is available for optional updates"
      : "Core scanning and bundled datasets remain available");
  }

  window.addEventListener("online", renderConnection);
  window.addEventListener("offline", renderConnection);
  renderConnection();

  if (window.MediScanAndroid?.checkForUpdates) {
    update.hidden = false;
    update.addEventListener("click", () => window.MediScanAndroid.checkForUpdates());
  }

  developers?.addEventListener("click", () => developerDialog?.showModal());
  closeDevelopers?.addEventListener("click", () => developerDialog?.close());
  developerDialog?.addEventListener("click", event => {
    if (event.target === developerDialog) developerDialog.close();
  });

  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
})();
