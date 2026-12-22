// Optional enhancements for the static downloads document. All installers and phone
// instructions are ordinary HTML so they remain usable without this script.
for (const [trigger, target] of [[".menu-trigger",".mobile-nav"], [".guide-button",".guide:not(.mobile-nav)"]]) {
  const dialog = document.querySelector(target);
  if (!dialog) continue;
  document.querySelector(trigger)?.addEventListener("click", () => dialog.showModal());
  dialog.querySelector(".close-guide")?.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
}

async function refresh() {
  const win = document.querySelector("[data-download-count=windows]");
  const mac = document.querySelector("[data-download-count=mac]");
  const status = document.querySelector("[data-mac-status]");
  const bar = document.querySelector("[data-mac-bar]");
  if (!win || !mac) return;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(),9000);
  try {
    const {countDownloads} = await import("./release-data.js");
    const stats = await countDownloads(controller.signal);
    win.textContent = stats.total.toLocaleString();
    mac.textContent = stats.macTotal.toLocaleString();
    const link = document.querySelector("[data-mac-release]");
    if (stats.mac && link && bar && status) {
      link.href = stats.mac;
      bar.hidden = false;
      status.hidden = true;
    } else if (status) {
      status.textContent = "No Mac installer is available yet.";
    }
  } catch {
    win.textContent = mac.textContent = "unavailable";
    if (status) status.textContent = "Couldn’t check for a Mac installer. Try again later.";
  } finally { clearTimeout(timeout); }
}
refresh();
