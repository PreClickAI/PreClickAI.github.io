"use client";

import { useEffect, useState } from "react";
import { Download, Monitor } from "lucide-react";

import { countDownloads, packageName, releases, repo } from "@/lib/release-data.mjs";

export function DownloadWin({ platform = "all" }: { platform?: "all" | "windows" | "mac" }) {
  const [mac, setMac] = useState("");
  const [macCount, setMacCount] = useState("—");
  const [count, setCount] = useState("—");
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    countDownloads(controller.signal)
      .then(info => { setCount(info.total.toLocaleString()); setMac(info.mac); setMacCount(info.macTotal.toLocaleString()); })
      .catch(() => { setCount("unavailable"); setMacCount("unavailable"); })
      .finally(() => clearTimeout(timeout));
    return () => { clearTimeout(timeout); controller.abort(); };
  }, []);
  return (
    <aside className="download-win" aria-label="Desktop downloads">
      {platform !== "mac" && <>
      <div className="download-bar">
        <a href={releases + "/latest/download/" + packageName}>
          <Monitor />Download for Windows<Download />
        </a>
        <span title="Windows installer and portable ZIP downloads across public releases">Downloads: <strong data-download-count="windows">{count}</strong></span>
      </div>
      <p>Windows 10 &amp; 11 · Optional startup · Unsigned installer</p>
      <div className="extra-downloads">
        <a href="/shield/">PreClick Shield for Chrome &amp; Edge</a>
        <a href={releases + "/latest/download/PreClick-Windows.zip"}>Portable ZIP</a>
        <a href={"https://github.com/" + repo + "#ask-preclick-on-windows"}>Set up Ask PreClick</a>
      </div>
      </>}
      {platform !== "windows" && <>
      <div className="download-bar">
        <a href={mac || releases} data-mac-release=""><Monitor /><b>{mac ? "Download for Mac" : macCount === "0" ? "No Mac installer yet · View releases" : "Check Mac releases"}</b><Download /></a>
        <span>Downloads: <strong data-download-count="mac">{macCount}</strong></span>
      </div>
      <p>macOS 13+ · Intel &amp; Apple Silicon · Early version, not notarized · Basic filename and URL checks only</p>
      </>}
    </aside>
  );
}
