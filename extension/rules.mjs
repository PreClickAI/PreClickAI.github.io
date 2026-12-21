// This extension never visits a download URL or reads the contents of a file.
const activeType = /\.(exe|msi|msix|bat|cmd|com|scr|cpl|pif|lnk|vbe?|vbs|ps1|jse?|wsf|jar|reg|dmg|pkg|apk|hta|iso|chm|url|docm|xlsm|pptm)$/i;
const documentType = /\.(pdf|docx?|xlsx?|png|jpe?g|txt|gif|mp[34]|csv|zip)\.[^.]+$/i;
const bidi = /[\u202a-\u202e\u2066-\u2069]/;
export function assess(item) {
  let name = item.filename?.split(/[\\/]/).pop() || "";
  let source;
  try {
    source = new URL(item.finalUrl || item.url);
    if (!name && /^https?:$/.test(source.protocol)) {
      const segment = source.pathname.split("/").pop();
      try { name = decodeURIComponent(segment); } catch { name = segment; }
    }
  } catch { /* A name can be checked even without a usable URL. */ }
  let score = 0;
  const reasons = [];
  function flag(level, message) {
    score = Math.max(score, level);
    reasons.push(message);
  }
  const trimmed = name.trimEnd().replace(/\.+$/, "");
  if (bidi.test(name)) flag(4, "The name contains hidden direction controls that can disguise the file type.");
  if (activeType.test(trimmed)) {
    if (documentType.test(trimmed)) flag(4, "A double extension makes an active file look like a document.");
    else flag(3, "This type of file can run software, execute instructions or open a link.");
  }
  if (source && /^https?:$/.test(source.protocol)) {
    if (source.username || source.password) flag(4, "The address includes a username that may hide the actual destination.");
    if (source.protocol === "http:") flag(2, "The download address uses unencrypted HTTP.");
    if (/(^|\.)xn--/i.test(source.hostname)) flag(2, "The domain uses encoded characters. Check for a lookalike name.");
  }
  return {
    score, reasons, host: source?.hostname || "",
    name: name.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, "?").slice(-180) || "Download",
  };
}
export function browserAllows(item) {
  // Never bypass or accept a browser's security decision.
  return !!item && (!item.danger || item.danger === "safe" || item.danger === "deepScannedSafe" || item.danger === "allowlistedByPolicy");
}
