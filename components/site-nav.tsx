"use client";

import Link from "next/link";
import Image from "next/image";
import { useRef } from "react";
import { CircleHelp, Download, History, LockKeyhole, ScanLine, ShieldCheck, X } from "lucide-react";
import { useHistory } from "@/lib/use-history";
import { localMode } from "@/lib/mode";

// Static hosts serve complete HTML documents, without a Next.js routing server.
export const AppLink = localMode ? "a" : Link;

export function SiteNav({ current }: { current: "check" | "history" | "download" }) {
  const count = useHistory().length;
  const dialog = useRef<HTMLDialogElement>(null);
  const history = current === "history";
  return (
    <header className="masthead">
      <AppLink className="brand" href="/" aria-label="PreClick AI home">
        <Image src="/mark-192.png" width={42} height={42} alt="" unoptimized />
        <span>PreClick <b>AI</b></span>
      </AppLink>
      <nav aria-label="Main">
        <AppLink className="history-link" href="/download/" aria-current={current === "download" ? "page" : undefined}><Download />Download</AppLink>
        <button className="guide-button" type="button" onClick={() => dialog.current?.showModal()} aria-label="How it works">
          <CircleHelp /><span>How it works</span>
        </button>
        <AppLink className="history-link" href={history ? "/" : "/history/"}>
          {history ? <><ScanLine />New check</> : <><History />History{count > 0 && <small>{count}</small>}</>}
        </AppLink>
      </nav>
      <dialog ref={dialog} aria-labelledby="about-title" className="guide"
        onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
        <div>
          <button type="button" aria-label="Close" className="close-guide" onClick={() => dialog.current?.close()}><X /></button>
          <h2 id="about-title">How PreClick works</h2>
          <h3><ScanLine /> Look for warning signs</h3>
          <p>Choose what to check. PreClick looks for misleading addresses, suspicious wording and disguised file types. It never follows a link or runs a file.</p>
          <h3><LockKeyhole /> Your privacy</h3>
          <p>{localMode
            ? "Checks run in this browser. Your files and messages stay on this device. Screenshot checks read English text only."
            : "Checks use our server and may use connected analysis services. Avoid sharing personal information or passwords."}</p>
          <p>History keeps up to 50 results and short labels here, including message previews. You can delete them in History.</p>
          <h3><ShieldCheck /> Windows downloads</h3>
          <p>The Windows app checks new files while open. GitHub counts installer and portable ZIP downloads, including repeats. Page visits and extension downloads are excluded.</p>
          <p>The optional browser extension can pause some suspicious transfers. It checks the name and address only. Very fast downloads can finish before it can pause them.</p>
          <p>For the extension, extract its ZIP and follow the included instructions. Install it only if your device permits local extensions.</p>
          <h3><ShieldCheck /> Before you act</h3>
          <p>A check can miss scams and malware. If you’re unsure, verify the request directly with the sender through a contact you already trust.</p>
        </div>
      </dialog>
    </header>
  );
}
