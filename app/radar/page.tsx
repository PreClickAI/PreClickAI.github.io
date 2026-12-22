import type { Metadata } from "next";
import { SiteNav } from "@/components/site-nav";
import feed from "@/public/radar.json";
import { RadarFeed } from "./radar-feed";
import { BellRing, Radio } from "lucide-react";

export const metadata: Metadata = { title: "Scam Radar · PreClick AI" };

export default function RadarPage() {
  return <>
    <SiteNav current="radar" />
    <main className="hub">
      <header className="sweep">
        <div>
          <div className="eyebrow"><Radio/> Public advisories</div>
          <h1>Scam Radar</h1>
          <p>See what scammers are trying, then read the original alert before you act.</p>
          <a href="/shield/#alerts" className="pill-action"><BellRing/> Get browser alerts</a>
        </div>
        <div className="dial" aria-hidden="true"><i/><i/><i/><b/></div>
      </header>
      <RadarFeed feed={feed}/>
    </main>
  </>;
}
