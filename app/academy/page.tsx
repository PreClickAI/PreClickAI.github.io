import type { Metadata } from "next";
import { SiteNav } from "@/components/site-nav";
import { GraduationCap } from "lucide-react";
import { Quiz } from "./quiz";
export const metadata:Metadata={title:"VexScan Academy · Spot the scam"};
export default function Academy(){
  return <>
    <SiteNav current="academy"/>
    <main className="hub">
      <header className="intro hub-intro"><div className="eyebrow"><GraduationCap/> Practice lab</div><h1>VexScan <span>Academy</span></h1><p>Five everyday scenarios. Decide what you would do before seeing the warning signs.</p></header>
      <Quiz/>
    </main>
  </>;
}
