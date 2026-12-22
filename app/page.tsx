import Image from "next/image";
import { CheckForm } from "@/components/check-form";
import { SiteNav } from "@/components/site-nav";
import { DesktopActions, WindowsCount } from "@/components/download-win";
import { Radar, ShieldCheck, GraduationCap, BookOpenCheck } from "lucide-react";

export default function Home() {
  return (
    <>
      <div className="landing">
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
          <DesktopActions />
        </main>
      </div>
      <footer className="site-resources">
        <nav aria-label="Explore PreClick">
          <a href="/radar/"><Radar/> Scam Radar</a>
          <a href="/shield/"><ShieldCheck/> PreClick Shield</a>
          <a href="/academy/"><GraduationCap/> Academy</a>
          <a href="/trust/"><BookOpenCheck/> Trust Center</a>
        </nav>
        <WindowsCount />
      </footer>
    </>
  );
}
