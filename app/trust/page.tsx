import type { Metadata } from "next";
import { SiteNav } from "@/components/site-nav";
import { LockKeyhole, ArrowUpRight, BadgeCheck, Fingerprint, FileSearch, Radio, Shield, ScrollText } from "lucide-react";
import { localMode } from "@/lib/mode";

export const metadata: Metadata = { title: "Trust Center · PreClick AI" };
const repo="https://github.com/PreClickAI/PreClickAI.github.io";
export default function Trust(){
 return <>
  <SiteNav current="trust"/>
  <main className="hub">
    <header className="intro hub-intro"><div className="eyebrow"><BadgeCheck/> Privacy &amp; transparency</div><h1>Trust <span>Center</span></h1><p>What gets checked, where your data goes, and when to get a second opinion.</p></header>
    <div className="info-grid trust-grid">
      <section className="paper"><LockKeyhole/><h2>Privacy on this site</h2>
        {localMode ? <p>Link, message, file, QR and screenshot checks run in the browser. No scan input is sent to an AI service. The site downloads a common hostname list for link checks. GitHub serves the site and supplies release counts, so it receives ordinary web requests.</p>
        : <p>This server build sends check inputs to the configured analysis routes. Those routes may use external AI, Safe Browsing and file reputation providers. Avoid submitting sensitive data.</p>}
        <p>Up to 50 results may be saved in this browser. These can include filenames, message excerpts and file fingerprints. Anyone with access to the browser profile could read them. Exported reports are separate files.</p>
        <a href="/history/">Manage local history <ArrowUpRight/></a>
      </section>
      <section className="paper"><FileSearch/><h2>Limits of a check</h2>
        <p>Risk scores summarize warning signs. They are not probabilities. A low score can miss new scams, and legitimate messages can be flagged.</p>
        <p>The web app reads file names and headers and computes a fingerprint. The public version does not submit files to a malware database. Screenshot checks depend on English text recognition. QR checks decode the content without opening it.</p>
        <p>Keep browser protections and antivirus enabled. Contact the sender through a channel you already know.</p>
      </section>
      <section className="paper"><Shield/><h2>Shield permissions</h2>
        <p>The desktop browser extension needs Downloads and Storage for transfer checks and paused review IDs. It reads metadata only. Link checks use scripting on web pages after you grant site access. A pending address stays in the source tab for up to two minutes while you decide. Shield keeps no browsing log.</p>
        <p>Optional notifications use a browser alarm to fetch public notices from this site and store notice IDs locally. You can turn off both options in the toolbar. Remove the extension to stop all checks.</p>
        <a href="/shield/">See setup and controls <ArrowUpRight/></a>
      </section>
      <section className="paper"><Fingerprint/><h2>Desktop apps and AI</h2>
        <p>The unsigned Windows app watches newly completed downloads while running. It asks the Windows antimalware provider to check files up to 32 MiB when available. That provider controls its own cloud settings. GitHub update checks can be switched off.</p>
        <p>Ask PreClick uses local screen text recognition. Only pressing Send shares reviewed text with Cloudflare Workers AI. Windows protects the token for your user account. Use Forget key to remove it. AI can give incorrect advice.</p>
        <p>The Mac preview is ad-hoc signed and has no Apple notarization. It checks filenames and URL patterns manually.</p>
      </section>
      <section className="paper"><Radio/><h2>Data and corrections</h2>
        <p><a href="/radar/">Scam Radar</a> lists selected <a href="https://consumer.ftc.gov/consumer-alerts">FTC consumer alerts</a> and <a href="https://www.ic3.gov/PSA">FBI IC3 advisories</a>. Dates belong to the publishers. PreClick adds its own tips. Listing an alert does not imply endorsement.</p>
        <p>The public link and QR checks compare the exact hostname with a snapshot of <a href="https://github.com/0xDanielLopez/phishunt-feed">Phishunt’s recent reports (CC0)</a>. Different pages can share a host. Lists older than 48 hours are skipped. No match cannot establish safety.</p>
        <p>Report mistakes to the original publisher or <a href={repo+"/issues"}>open a public project issue</a>. Leave out private details, screenshots, secret keys and live suspicious links.</p>
      </section>
      <section className="paper"><ScrollText/><h2>Source and releases</h2>
        <p>Review the public source, changes and packaging steps before installing. Shield is packaged separately with the website. The desktop releases have their own installers and version numbers.</p>
        <div className="resource-links">
          <a href={repo}>Source repository <ArrowUpRight/></a>
          <a href={repo+"/releases"}>Desktop release notes <ArrowUpRight/></a>
          <a href={repo+"/tree/main/extension"}>Shield source &amp; manifest <ArrowUpRight/></a>
          <a href={repo+"/actions"}>Build and test history <ArrowUpRight/></a>
        </div>
      </section>
    </div>
  </main>
 </>;
}
