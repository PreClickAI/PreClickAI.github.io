(() => {
  if (chrome.extension.inIncognitoContext || globalThis.preclickWatching) return;
  globalThis.preclickWatching = true;
  let enabled = true;
  const pending = new Map();
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.linksEnabled) {
      enabled = changes.linksEnabled.newValue === true;
      if (!enabled) pending.clear();
    }
  });
  chrome.runtime.onMessage.addListener((request, sender, reply) => {
    if (!enabled || sender.id !== chrome.runtime.id || sender.url?.split("#")[0] !== chrome.runtime.getURL("link.html")) return;
    const entry = pending.get(request.token);
    if (!entry || Date.now() > entry.until) { pending.delete(request.token); return; }
    if (request.type === "preview") reply(entry.risk);
    if (request.type === "discard") { pending.delete(request.token); reply({done:true}); }
    if (request.type === "approve") { pending.delete(request.token); reply({url:entry.url}); }
  });
  function inspect(event) {
    if (!enabled || !event.isTrusted || event.defaultPrevented ||
        (event.type === "auxclick" ? event.button !== 1 : event.button !== 0)) return;
    const anchor = event.composedPath().find(element => element instanceof HTMLAnchorElement);
    if (!anchor?.href || anchor.href.length > 16384) return;
    const url = anchor.href;
    const risk = globalThis.preclickInspectLink(url, (anchor.innerText || "").slice(0,260),location.hostname);
    if (!risk) return;
    try { if (!chrome.runtime.id) return; } catch { return; }
    event.preventDefault();
    event.stopImmediatePropagation();
    const token = [...crypto.getRandomValues(new Uint32Array(4))].map(n=>n.toString(16).padStart(8,"0")).join("");
    // The full address remains only in this document until the user explicitly approves it.
    pending.set(token,{risk,url,until:Date.now()+120000});
    setTimeout(()=>pending.delete(token),120000);
    chrome.runtime.sendMessage({type:"review-link",token}).then(ok=>{
      if (!ok) throw new Error();
    }).catch(()=>{
      pending.delete(token);
      window.alert("PreClick Shield stopped a suspicious link but could not display the review. Refresh the page and try again.");
    });
  }
  window.addEventListener("click",inspect,true);
  window.addEventListener("auxclick",inspect,true);
})();
