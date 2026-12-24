"use client";

import { useEffect, useState } from "react";
import { Download, Monitor } from "lucide-react";

import { countDownloads, packageName, releases } from "@/lib/release-data.mjs";
import { localMode } from "@/lib/mode";

function WindowsInstaller() {
  return <a href={releases + "/latest/download/" + packageName} title="Windows 10 and 11 · Unsigned installer">
    <Monitor />Download for Windows<Download />
  </a>;
}

export function DesktopActions() {
  return (
    <aside className="desktop-actions" aria-label="Desktop downloads">
      <WindowsInstaller />
      <a href={localMode ? "/downloads/#mac" : "/download/#mac"}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
          <path d="M16.9 1.5c.2 2.7-1.9 5.2-4.7 5.3-.2-2.6 2.2-5.1 4.7-5.3ZM20.6 8.9a5.2 5.2 0 0 0 .7 9c-.7 1.8-2.4 5.1-4.5 5.1-1.5 0-2.1-.9-4-.9s-2.9.9-4.1.9C6 23 2.9 16.7 2.9 12.9c0-3.6 2.3-6.2 5.5-6.2 1.7 0 3.1 1 4.1 1 1.2 0 2.7-1.1 4.3-1.1 1.8 0 3.1.8 3.8 2.3Z"/>
        </svg>
        macOS releases (check availability)<Download />
      </a>
    </aside>
  );
}

function useDownloads() {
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
  return { count, mac, macCount };
}

export function WindowsCount() {
  const { count } = useDownloads();
  return <span title="Latest Windows installer asset downloads; repeat downloads may count">Latest installer downloads: <strong data-download-count="windows">{count}</strong></span>;
}

function MacDownload() {
  const { mac, macCount } = useDownloads();
  return <>
    <p data-mac-status="" aria-live="polite" hidden={!!mac}>
      {macCount === "unavailable" ? "Couldn’t check for a Mac installer. Try again later." :
        macCount === "—" ? "Use the web app if a Mac installer is unavailable." : "No Mac installer is available yet."}
    </p>
    <div className="download-bar" data-mac-bar="" hidden={!mac}>
      <a href={mac || undefined} data-mac-release=""><Monitor />Download for Mac<Download /></a>
      <span>Latest installer downloads: <strong data-download-count="mac">{macCount}</strong></span>
      <p>macOS 13+ · Intel &amp; Apple Silicon · Early version, not notarized · Basic filename and URL checks only</p>
    </div>
  </>;
}

export function DownloadWin({ platform }: { platform: "windows" | "mac" }) {
  return <aside className="download-win" aria-label="Desktop downloads">
    {platform === "mac" ? <MacDownload /> : <>
      <div className="download-bar"><WindowsInstaller /><WindowsCount /></div>
      <p>Windows 10 &amp; 11 · Optional startup · Unsigned installer</p>
    </>}
  </aside>;
}
