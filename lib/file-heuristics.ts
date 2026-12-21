import type { Signal } from "./verdict";

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
const RISKY_EXT = new Set(["exe", "scr", "bat", "cmd", "com", "msi", "js", "jse", "vbs", "vbe", "wsf", "ps1", "jar", "apk", "dmg", "pkg", "lnk", "hta", "iso", "docm", "xlsm", "pptm", "reg", "sh"]);
const DOC_EXT = new Set(["pdf", "doc", "docx", "xls", "xlsx", "jpg", "jpeg", "png", "txt", "mp4", "zip"]);
// Standard harmless antivirus test string, assembled so this source file isn't itself flagged.
const EICAR = ["X5O!P%@AP[4\\PZX54(P^)7CC)7}$", "EICAR-STANDARD-ANTIVIRUS-TEST-FILE!", "$H+H*"].join("");

function executableKind(b: Uint8Array): string | null {
  if (b[0] === 0x4d && b[1] === 0x5a) return "Windows executable";
  if (b[0] === 0x7f && b[1] === 0x45 && b[2] === 0x4c && b[3] === 0x46) return "Linux executable";
  const m = ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0;
  if ([0xfeedface, 0xfeedfacf, 0xcefaedfe, 0xcffaedfe, 0xcafebabe].includes(m)) return "macOS/Java executable";
  return null;
}

/** Local checks only; the file is never executed or opened. */
export function analyzeFile(name: string, bytes: Uint8Array): Signal[] {
  const signals: Signal[] = [];
  const add = (level: Signal["level"], message: string, code: string) => signals.push({ source: "heuristics", level, message, code });
  const parts = name.toLowerCase().split(".");
  const ext = parts.length > 1 ? parts[parts.length - 1] : "";

  if (new TextDecoder("latin1").decode(bytes.subarray(0, 1024)).includes(EICAR)) add("dangerous", "Contains the standard antivirus test signature (EICAR). Harmless test file, but real scanners treat it as malware.", "file.eicar");
  const exe = executableKind(bytes);
  if (exe && !RISKY_EXT.has(ext)) add("dangerous", `File is named ".${ext || "(none)"}" but is really a ${exe}. Disguised programs are a classic malware trick.`, "file.disguised-exe");
  else if (exe) add("suspicious", `This is a ${exe}. Only run programs from sources you fully trust.`, "file.executable");
  if (RISKY_EXT.has(ext)) add("suspicious", `".${ext}" files can run code or macros.`, "file.risky-ext");
  if (parts.length > 2 && RISKY_EXT.has(ext) && DOC_EXT.has(parts[parts.length - 2])) add("dangerous", `Double extension ("${name}") disguises a program as a document.`, "file.double-ext");
  if (/[‮]/.test(name)) add("dangerous", "File name uses a hidden right-to-left character to fake its extension.", "file.rtl");
  return signals;
}
