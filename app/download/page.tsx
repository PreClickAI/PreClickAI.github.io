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
      <section className={styles.platform}>
        <Preview platform="App" />
        <div className={styles.copy}>
          <h1>VexScan</h1><p>Check suspicious links and files across your devices. Available on Windows and the web, with mobile home-screen installation and Mac preview availability.</p>
          <div className={styles.deviceOptions}>
            <div id="windows"><DownloadWin platform="windows" /></div>
            <details id="mac"><summary>macOS</summary><AppLink className={styles.install} href="/">Open the web app</AppLink><DownloadWin platform="mac" /></details>
            <div id="iphone"><IPhoneInstall /></div>
            <details id="android"><summary>Android</summary><p>Open VexScan in Chrome, tap the three-dot menu and choose Add to Home screen or Install if offered.</p><AppLink className={styles.install} href="/">Open the web app</AppLink></details>
          </div>
        </div>
      </section>
      <section id="shield" className={styles.platform}>
        <Preview platform="VexShield" />
        <div className={styles.copy}><span className={styles.beta}>BETA · IN DEVELOPMENT</span><h2>VexShield</h2><p>Our upcoming Chrome extension for link warnings and download reviews. Currently in development and not officially released.</p><p>Coming soon.</p></div>
      </section>
    </main>
  </>;
}
