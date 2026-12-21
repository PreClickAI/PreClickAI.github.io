import { assess, browserAllows } from "./rules.mjs";
const el = id => document.getElementById(id);
const param = new URLSearchParams(location.search).get("id");
let id = param && /^\d+$/.test(param) ? Number(param) : null;
let action = false;
function message(title, note, status = "PreClick AI") {
  el("title").textContent = title;
  el("note").textContent = note;
  el("state").textContent = status;
  el("choices").hidden = el("card").hidden = true;
  el("close").hidden = false;
}
async function current() {
  if (id === null) return null;
  const [item] = await chrome.downloads.search({id});
  const key = "review-" + id;
  const state = await chrome.storage.session.get(key);
  if (!item || item.incognito || item.state !== "in_progress" || !item.paused || state[key] !== "paused") return null;
  return item;
}
async function load() {
  if (id === null) {
    const state = await chrome.storage.session.get(null);
    for (const [key, value] of Object.entries(state)) {
      if (!/^review-\d+$/.test(key) || value !== "paused") continue;
      id = Number(key.slice(7));
      if (await current()) break;
      id = null;
    }
    if (id === null) return message("Download checks are on", "PreClick checks the names and addresses of new downloads locally. No transfers are waiting for your review.", "Browser protection");
  }
  const item = await current();
  if (!item) return message("Transfer no longer paused", "Check your browser’s downloads list for the current status.");
  const info = assess(item);
  el("state").textContent = "Download paused";
  el("title").textContent = "Are you sure you want to continue?";
  el("name").textContent = info.name;
  el("host").textContent = info.host;
  el("level").textContent = info.score ? (info.score >= 4 ? "High" : "Caution") + " · " + info.score + "/5" : "Recheck the source";
  [...el("meter").children].forEach((bar,i) => { bar.style.background = i < info.score ? (info.score >= 4 ? "#f05c45" : "#f2a52a") : ""; });
  el("reasons").replaceChildren(...info.reasons.map(text => {
    const li = document.createElement("li");
    li.textContent = text;
    return li;
  }));
  el("card").hidden = false;
  el("choices").hidden = false;
  el("cancel").disabled = false;
  el("resume").disabled = !browserAllows(item);
  el("note").textContent = browserAllows(item)
    ? "This rating uses the name and source address only. Closing this window leaves the download paused. Resume only if you trust the source."
    : "Your browser flagged this transfer. Review it in the browser’s downloads list.";
}
async function decide(choice) {
  if (action) return;
  action = true;
  el("cancel").disabled = el("resume").disabled = true;
  try {
    const item = await current();
    if (!item || (choice === "resume" && !browserAllows(item))) return await load();
    if (choice === "cancel") await chrome.downloads.cancel(id);
    else await chrome.downloads.resume(id);
    window.close();
  } catch {
    message("Check your browser’s downloads", "The browser could not complete this action. PreClick cannot override browser safety settings.");
  } finally { action = false; }
}
el("cancel").onclick = () => decide("cancel");
el("resume").onclick = () => decide("resume");
el("close").onclick = () => window.close();
chrome.downloads.onChanged.addListener(change => {
  if (!action && change.id === id && (change.state || change.paused || change.danger || change.filename)) load().catch(window.close.bind(window));
});
load().catch(() => message("No details available", "Open the browser’s Downloads page for the current status."));
