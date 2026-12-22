import type { Metadata } from "next";
import { SiteNav } from "@/components/site-nav";
import { ArrowRight, BellRing, Download, MousePointerClick, ShieldCheck } from "lucide-react";
import manifest from "@/extension/manifest.json";
export const metadata:Metadata={title:"PreClick Shield · Chrome & Edge"};
export default function ShieldPage(){
  return <>
    <SiteNav current="shield"/>
    <main className="hub">
      <header className="sweep shield-hero">
        <div><div className="eyebrow"><ShieldCheck/> Desktop browser extension · v{manifest.version}</div>
          <h1>PreClick Shield</h1>
          <p>See where a suspicious link really leads before you open it. Get a second look at risky downloads.</p>
          <a className="pill-action" href="/PreClick-Browser.zip" download><Download/> Download Shield ZIP</a>
          <small>For Chrome and Edge · Manual installation</small>
        </div>
        <div className="shield-demo" aria-label="Illustrative warning">
          <small>Example link review</small>
          <h2>Check this destination</h2>
          <span>Link text</span><b>store.example</b>
          <span>Actual hostname</span><b>account-update.example</b>
          <div className="mini-grade" aria-label="Example risk 4 out of 5"><i/><i/><i/><i/><i/></div>
          <p>The displayed address and the destination don’t match.</p>
        </div>
      </header>
      <div className="info-grid">
        <section className="paper">
          <h2>Set up Shield</h2>
          <ol className="steps">
            <li>Extract the ZIP to a folder you’ll keep. If you use the previous download checker, remove or disable that copy first.</li>
            <li>Open <code>chrome://extensions</code> or <code>edge://extensions</code> in the address bar.</li>
            <li>On devices that permit local extensions, enable Developer mode. Choose <b>Load unpacked</b> and select the folder containing <code>manifest.json</code>.</li>
            <li>Pin Shield, open it, and turn on <b>Link warnings</b> if you want them. Review the site permission and reload existing tabs.</li>
          </ol>
        </section>
        <section className="paper">
          <h2>Choose what to check</h2>
          <h3><MousePointerClick/> Link warnings</h3>
          <p>Optional access to HTTP and HTTPS pages lets Shield compare clicked links with their labels locally. Typed addresses, redirects, embedded frames and scripted navigation may be missed.</p>
          <h3><Download/> Download reviews</h3>
          <p>Enabled on install. Shield checks download names and addresses and can request a pause. Fast downloads can finish first. Your browser’s safety checks still apply.</p>
          <h3 id="alerts"><BellRing/> Scam Radar alerts</h3>
          <p>Turn on notifications in Shield to check for new public notices every six hours while the browser runs. The first check establishes a starting point. Turn them off in the same panel.</p>
          <a className="inline-action" href="/radar/">Browse Scam Radar <ArrowRight/></a>
        </section>
      </div>
      <p className="note-copy">Shield skips private windows. Unpacked extensions need manual updates. Extract a new copy and reload it on the extensions page. <a href="/trust/">Review permissions and limitations</a></p>
    </main>
  </>;
}
