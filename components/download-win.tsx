"use client";

import { useEffect, useState } from "react";
import { Download, Monitor } from "lucide-react";

const repo = "PreClickAI/PreClickAI.github.io";
const packageName = "PreClick-Windows.zip";
const releases = "https://github.com/" + repo + "/releases";

// Count actual GitHub release assets, including older versions. Visits never increment the count.
async function countDownloads(signal: AbortSignal) {
  let total = 0;
  let available = false;
  for (let page = 1; ; page++) {
    const response = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100&page=${page}`, {
      signal, credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store",
    });
    if (!response.ok) throw new Error("GitHub release data unavailable");
    const list: { draft: boolean; prerelease: boolean; assets: { name: string; download_count: number }[] }[] = await response.json();
    for (const release of list) {
      if (release.draft || release.prerelease) continue;
      for (const asset of release.assets) {
        if (asset.name === packageName) {
          available = true;
          total += asset.download_count;
        }
      }
    }
    if (list.length < 100) return { available, total };
  }
}

export function DownloadWin() {
  const [count, setCount] = useState("…");
  const [ready, setReady] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    countDownloads(controller.signal)
      .then(info => { setCount(info.total.toLocaleString()); setReady(info.available); })
      .catch(() => setCount("unavailable"))
      .finally(() => clearTimeout(timeout));
    return () => { clearTimeout(timeout); controller.abort(); };
  }, []);
  return (
    <aside className="download-win" aria-label="Windows download">
      <div className="download-bar">
        <a href={ready ? releases + "/latest/download/" + packageName : releases}>
          <Monitor />{ready ? "Download for Windows" : "Windows releases"}<Download />
        </a>
        <span title="Total downloads of the Windows ZIP across public releases">Downloads: <strong>{count}</strong></span>
      </div>
      <p>Checks new files in Downloads while the app is open.</p>
    </aside>
  );
}
