"use client";

import Link from "next/link";
import Image from "next/image";
import { useRef, type ComponentPropsWithoutRef } from "react";
import { CircleHelp, Download, History, LockKeyhole, ScanLine, ShieldCheck, X, Menu, Radar, GraduationCap, Shield, BookOpenCheck } from "lucide-react";
import { useHistory } from "@/lib/use-history";
import { localMode } from "@/lib/mode";

// Static hosts serve complete HTML documents, without a Next.js routing server.
export function AppLink(props: ComponentPropsWithoutRef<"a"> & { href:string }) {
  const Target = localMode ? "a" : Link;
  return <Target {...props} />;
}

const pages = [
  ["ask","Ask VexScan",CircleHelp], ["radar","Scam Radar",Radar], ["shield","Shield",Shield], ["academy","Academy",GraduationCap],
  ["trust","Trust Center",BookOpenCheck], ["download","Download",Download],
] as const;
function pageHref(route:string) {
  return localMode && route === "download" ? "/downloads/" : "/"+route+"/";
}
export function SiteNav({ current }: { current: "check" | "history" | typeof pages[number][0] }) {
  const count = useHistory().length;
  const dialog = useRef<HTMLDialogElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const history = current === "history";
  return (
    <header className="masthead">
      <AppLink className="brand" href="/" aria-label="VexScan home">
        <Image src="/mark-192.png" width={42} height={42} alt="" unoptimized />
        <span>VexScan</span>
      </AppLink>
      <nav aria-label="Main">
        {current === "check" ?
          <AppLink className="home-download" href={pageHref("download")}><Download />Download</AppLink> :
          pages.map(([route,name]) => <AppLink key={route} className="section-link" href={pageHref(route)} aria-current={current === route ? "page" : undefined}>{name}</AppLink>)}
        {current === "check" && <AppLink className="section-link" href="/ask/">Ask VexScan</AppLink>}
        <button className="guide-button" type="button" onClick={() => dialog.current?.showModal()} aria-label="How it works" title="How it works">
          <CircleHelp />{current === "check" && <span>How it works</span>}
        </button>
        <AppLink className="history-link" href={history ? "/" : "/history/"}>
          {history ? <><ScanLine />New check</> : <><History />History{count > 0 && <small>{count}</small>}</>}
        </AppLink>
        <button className="menu-trigger" type="button" onClick={() => menu.current?.showModal()} aria-label="Open navigation"><Menu /></button>
      </nav>
      <dialog ref={menu} aria-label="Navigation" className="guide mobile-nav" onClick={e => { if (e.target === menu.current) menu.current.close(); }}>
        <div>
          <button type="button" aria-label="Close navigation" className="close-guide" onClick={() => menu.current?.close()}><X /></button>
          <h2>Explore VexScan</h2>
          <AppLink href="/"><ScanLine/> Check something</AppLink>
          {pages.map(([route,name,Icon])=><AppLink key={route} href={pageHref(route)} aria-current={current===route?"page":undefined}><Icon/>{name}</AppLink>)}
          <AppLink href="/history/"><History/> Dashboard &amp; history</AppLink>
        </div>
      </dialog>
      <dialog ref={dialog} aria-labelledby="about-title" className="guide"
        onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
        <div>
          <button type="button" aria-label="Close" className="close-guide" onClick={() => dialog.current?.close()}><X /></button>
          <h2 id="about-title">How VexScan works</h2>
          <h3><ScanLine /> Look for warning signs</h3>
          <p>Choose what to check. VexScan looks for misleading addresses, suspicious wording and disguised file types. It never follows a link or runs a file.</p>
          <h3><LockKeyhole /> Your privacy</h3>
          <p>{localMode
            ? "Checks run in this browser. Your files and messages stay on this device. Screenshot checks read English text only."
            : "Checks use our server and may use connected analysis services. Avoid sharing personal information or passwords."}</p>
          <p>History keeps up to 50 results and short labels here, including message previews. You can delete them in History.</p>
          <h3><ShieldCheck /> Windows downloads</h3>
          <p>The Windows app checks new files while open. The counter shows the newest published Windows installer asset downloads, including repeat downloads. Page visits and extension downloads are excluded.</p>
          <p>VexScan Shield can pause some suspicious transfers. Fast downloads can finish first. Turn on link warnings to review misleading addresses before opening them.</p>
          <p>For the extension, extract its ZIP and follow the included instructions. Install it only if your device permits local extensions.</p>
          <h3><ShieldCheck /> Before you act</h3>
          <p>A check can miss scams and malware. If you’re unsure, verify the request directly with the sender through a contact you already trust.</p>
        </div>
      </dialog>
    </header>
  );
}
