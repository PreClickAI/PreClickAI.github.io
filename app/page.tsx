import Image from "next/image";
import { CheckForm } from "@/components/check-form";
import { SiteNav } from "@/components/site-nav";
import { DownloadWin } from "@/components/download-win";
import { Radar, ShieldCheck, ArrowUpRight } from "lucide-react";

export default function Home() {
  return (
    <>
      <SiteNav current="check" />
      <main className="home">
        <header className="intro">
          <div className="hero-mark" aria-hidden="true">
            <Image src="/logo.png" alt="" width={140} height={140} unoptimized preload />
            <i /><i /><i />
          </div>
          <h1>Check before you <span>click.</span></h1>
          <p>Spot suspicious links, messages, and files in seconds.</p>
        </header>
        <CheckForm />
        <div className="explore-row">
          <a href="/radar/"><Radar/> Scam Radar <ArrowUpRight/></a>
          <a href="/shield/"><ShieldCheck/> PreClick Shield <ArrowUpRight/></a>
        </div>
        <DownloadWin />
      </main>
    </>
  );
}
