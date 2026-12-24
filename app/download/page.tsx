import Image from "next/image";
import type { Metadata } from "next";
import { AppLink, SiteNav } from "@/components/site-nav";
import { DownloadWin } from "@/components/download-win";
import { IPhoneInstall } from "./iphone-install";
import styles from "./download.module.css";

export const metadata:Metadata = {title:"Downloads · VexScan"};

function Preview({ platform }: { platform: string }) {
  return <div className={styles.art} data-platform={platform}>
    <div className={styles.prompt}>Check before you click.</div>
    <div className={styles.window}>
      <div className={styles.titlebar}>VexScan · {platform}</div>
      <div className={styles.preview}>
        <Image src="/mark-192.png" width={64} height={64} alt="" unoptimized />
        <h2>Review a link or file</h2>
        <div className={styles.field}>https://example.com</div>
        <div className={styles.action}>Check link</div>
        <div className={styles.result}>Review the source before opening.<small>Basic checks do not guarantee safety.</small></div>
      </div>
    </div>
    <span className={styles.note}>Illustrative {platform} preview</span>
  </div>;
}
export default function DownloadPage() {
  return <>
    <SiteNav current="download" />
    <main className={styles.page}>
      <section id="windows" className={styles.platform}>
        <Preview platform="Windows" />
        <div className={styles.copy}><h1>Download VexScan for Windows</h1><p>Review suspicious links and files on your Windows PC.</p><DownloadWin platform="windows" /></div>
      </section>
      <section id="mac" className={styles.platform}>
        <div className={styles.copy}><h2>VexScan for Mac</h2><p>Use VexScan in your browser or check for a desktop preview for Intel and Apple Silicon Macs.</p><AppLink className={styles.install} href="/">Open the web app</AppLink><DownloadWin platform="mac" /></div>
        <Preview platform="Mac" />
      </section>
      <section id="iphone" className={styles.platform}>
        <Preview platform="iPhone" />
        <div className={styles.copy}><h2>Get VexScan for iPhone</h2><p>Add the web app to your Home Screen. No App Store download required.</p><IPhoneInstall /></div>
      </section>
      <section id="android" className={styles.platform}>
        <div className={styles.copy}><h2>Get VexScan for Android</h2><p>Open this site in Chrome on Android. Tap the three-dot menu, choose <strong>Add to Home screen</strong> and select <strong>Install</strong> if offered. You can also create a shortcut.</p><AppLink className={styles.install} href="/">Open the web app</AppLink></div>
        <Preview platform="Android" />
      </section>
      <section id="shield" className={styles.platform}><Preview platform="Shield" /><div className={styles.copy}><h2>VexScan Shield</h2><p>Get optional link warnings, download reviews and Scam Radar notifications in Chrome or Edge on desktop.</p><a className={styles.install} href="/shield/">Get Shield</a></div></section>
    </main>
  </>;
}
