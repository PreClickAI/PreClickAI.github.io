// Loaded only in the extension's isolated world. No network or page-wide text collection.
(() => {
  const shorteners = new Set(["bit.ly","tinyurl.com","t.co","is.gd","rb.gy","cutt.ly","tiny.cc","ow.ly"]);
  const brands = ["paypal","microsoft","google","apple","amazon","netflix","instagram","discord","facebook","github"];
  function inspectLink(raw, label = "", from = "") {
    let dest;
    try { dest = new URL(raw); } catch { return null; }
    if (!/^https?:$/.test(dest.protocol)) return null;
    const host = dest.hostname.toLowerCase().replace(/\.$/, "");
    const reasons = [];
    let score = 0;
    const flag = (value, text) => { reasons.push(text); score = Math.max(value,score); };
    if (dest.username || dest.password) flag(5, "The part before @ can make this address look like a different website.");
    const text = label.trim().slice(0,260);
    if (/^(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:\/[^\s]*)?$/i.test(text)) {
      try {
        const visible = new URL(/^https?:/i.test(text) ? text : "https://"+text).hostname.toLowerCase();
        if (visible.replace(/^www\./,"") !== host.replace(/^www\./,""))
          flag(4,"The address shown on the link differs from the actual destination.");
      } catch { /* The label is not a URL. */ }
    }
    if (host !== from) {
      if (shorteners.has(host.replace(/^www\./,""))) flag(2, "A shortened link hides where you will end up.");
      if (/(^|\.)xn--/.test(host)) flag(2, "The domain uses encoded characters. Check the spelling for lookalikes.");
      if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || host.startsWith("[")) flag(3,"A numeric address makes it harder to identify the owner.");
      const parts = host.split(".");
      const suffix = /^(?:com|org|co|net|gov|ac|edu)$/.test(parts.at(-2)) && parts.at(-1).length === 2 ? 3 : 2;
      const root = parts.slice(-suffix)[0] || "";
      const normalized = root.replace(/0/g,"o").replace(/1/g,"l").replace(/-/g,"");
      if (brands.some(b => root !== b && (normalized === b ||
          (normalized.includes(b) && /account|login|support|secure|verify|billing/.test(normalized)) ||
          parts.slice(0,-suffix).includes(b))))
        flag(4,"A familiar company name appears inside another domain. Check the actual address before signing in.");
      if (dest.protocol === "http:" && /login|signin|verify|password|billing|checkout|wallet/i.test(host+dest.pathname))
        flag(4, "This link suggests a sensitive action over an unencrypted connection.");
    }
    if (/\.((pdf|jpg|png|txt|docx?)\.)?(exe|msi|scr|bat|ps1|hta|cmd|vbs)$/i.test(dest.pathname))
      flag(3,"The link appears to lead directly to a program or script.");
    return score ? {host,score,reasons} : null;
  }
  globalThis.preclickInspectLink = inspectLink;
})();
