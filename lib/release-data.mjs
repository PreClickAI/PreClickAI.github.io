export const repo = "VexScan/vexscan.github.io";
export const releases = "https://github.com/" + repo + "/releases";
export const packageName = "VexScan-Setup.exe";

// Statistics are optional. A missing API response must never replace a working installer link.
export async function countDownloads(signal) {
  let total = 0, mac = "", macTotal = 0;
  for (let page = 1; ; page++) {
    const response = await fetch("https://api.github.com/repos/" + repo + "/releases?per_page=100&page=" + page, {
      signal, credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store",
    });
    if (!response.ok) throw new Error("GitHub release data unavailable");
    const list = await response.json();
    for (const release of list) {
      if (release.draft || release.prerelease) continue;
      for (const asset of release.assets) {
        const downloads = Number.isSafeInteger(asset.download_count) ? asset.download_count : 0;
        if (asset.name === "VexScan-macOS.dmg" && asset.browser_download_url?.startsWith(releases + "/download/")) {
          mac ||= asset.browser_download_url;
          macTotal += downloads;
        }
        // Keep historical downloads from before the rename in the displayed total.
        if (asset.name === packageName || asset.name === "PreClick-Setup.exe" || asset.name === "PreClick-Windows.zip") total += downloads;
      }
    }
    if (list.length < 100) return { total, mac, macTotal };
  }
}
