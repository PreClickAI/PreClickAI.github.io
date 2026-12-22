import { assess, browserAllows } from "./rules.mjs";
import "./shield.mjs";

const active = new Set();
const reconsider = new Set();
const key = id => "review-" + id;
async function lookup(id) {
  const [item] = await chrome.downloads.search({ id });
  return item;
}

async function inspect(id) {
  if (active.has(id)) { reconsider.add(id); return; }
  active.add(id);
  try {
    const item = await lookup(id);
    if (!item || item.incognito || item.state !== "in_progress" || item.paused || !browserAllows(item)) return;
    if ((await chrome.storage.session.get(key(id)))[key(id)]) return;
    const risk = assess(item);
    if (!risk.score) return;
    // Only record that *we* requested a pause. Never resume a user-paused transfer.
    await chrome.downloads.pause(id);
    await chrome.storage.session.set({ [key(id)]: "paused" });
    const check = await lookup(id);
    if (!check?.paused || check.state !== "in_progress") {
      await chrome.storage.session.remove(key(id));
      return;
    }
    await chrome.windows.create({
      url: chrome.runtime.getURL("review.html?id=" + id),
      type: "popup", width: 460, height: 590, focused: true,
    }).catch(() => { /* The download is still accessible from the toolbar and browser downloads list. */ });
  } finally {
    active.delete(id);
    if (reconsider.delete(id)) queue(id);
  }
}
function queue(id) {
  // A quick transfer can finish between the event and pause(). Let the desktop check handle it.
  inspect(id).catch(() => {});
}

chrome.downloads.onCreated.addListener(item => { if (!item.incognito) queue(item.id); });
chrome.downloads.onChanged.addListener(delta => {
  if (delta.state && delta.state.current !== "in_progress") {
    chrome.storage.session.remove(key(delta.id));
    return;
  }
  if (delta.paused?.current === false) {
    chrome.storage.session.get(key(delta.id)).then(state => {
      if (state[key(delta.id)] === "paused") chrome.storage.session.set({ [key(delta.id)]: "reviewed" });
    });
  }
  if (delta.filename || delta.finalUrl || delta.danger) queue(delta.id);
});
chrome.downloads.onErased.addListener(id => chrome.storage.session.remove(key(id)));
