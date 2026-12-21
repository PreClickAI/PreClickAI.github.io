"use client";

import { useEffect, useState } from "react";
import { Download, Monitor } from "lucide-react";

const repo = "PreClickAI/PreClickAI.github.io";
const packageName = "PreClick-Setup.exe";
const releases = "https://github.com/" + repo + "/releases";

// Count actual GitHub release assets, including older versions. Visits never increment the count.
async function countDownloads(signal: AbortSignal) {
  let total = 0;
  const available = { installer: false, browser: false };
  let mac = "", macTotal = 0;
  for (let page = 1; ; page++) {
    const response = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100&page=${page}`, {
      signal, credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store",
    });
    if (!response.ok) throw new Error("GitHub release data unavailable");
    const list: { draft: boolean; prerelease: boolean; assets: { name: string; download_count: number; browser_download_url: string }[] }[] = await response.json();
    for (const release of list) {
      if (release.draft || release.prerelease) continue;
      for (const asset of release.assets) {
        if (asset.name === "PreClick-macOS.dmg") { mac ||= asset.browser_download_url; macTotal += asset.download_count; }
        if (asset.name === packageName) available.installer = true;
        if (asset.name === "PreClick-Browser.zip") available.browser = true;
        if (asset.name === packageName || asset.name === "PreClick-Windows.zip") total += asset.download_count;
      }
    }
    if (list.length < 100) return { available, total, mac, macTotal };
  }
}

export function DownloadWin({ platform = "all" }: { platform?: "all" | "windows" | "mac" }) {
  const [mac, setMac] = useState("");
  const [macCount, setMacCount] = useState("…");
  const [count, setCount] = useState("…");
  const [ready, setReady] = useState({ installer: true, browser: true });
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    countDownloads(controller.signal)
      .then(info => { setCount(info.total.toLocaleString()); setReady(info.available); setMac(info.mac); setMacCount(info.macTotal.toLocaleString()); })
      .catch(() => { setCount("unavailable"); setMacCount("unavailable"); })
      .finally(() => clearTimeout(timeout));
    return () => { clearTimeout(timeout); controller.abort(); };
  }, []);
  return (
    <aside className="download-win" aria-label="Desktop downloads">
      {platform !== "mac" && <>
      <div className="download-bar">
        <a href={ready.installer ? releases + "/latest/download/" + packageName : releases}>
          <Monitor />{ready.installer ? "Download for Windows" : "Windows releases"}<Download />
        </a>
        <span title="Windows installer and portable ZIP downloads across public releases">Downloads: <strong>{count}</strong></span>
      </div>
      <p>Windows 10 &amp; 11 · Optional startup · Unsigned installer</p>
      <div className="extra-downloads">
        <a href={ready.browser ? releases + "/latest/download/PreClick-Browser.zip" : releases}>Chrome &amp; Edge extension</a>
        <a href={releases + "/latest/download/PreClick-Windows.zip"}>Portable ZIP</a>
        <a href={"https://github.com/" + repo + "#ask-preclick-on-windows"}>Set up Ask PreClick</a>
      </div>
      </>}
      {platform !== "windows" && <>
      <div className="download-bar">
        <a href={mac || releases}><Monitor />{mac ? "Download for Mac" : "macOS releases (check availability)"}<Download /></a>
        <span>Downloads: <strong>{macCount}</strong></span>
      </div>
      <p>macOS 13+ · Intel &amp; Apple Silicon · Early version, not notarized · Basic filename and URL checks only</p>
      </>}
    </aside>
  );
}
