import Image from "next/image";
import { SiteNav } from "@/components/site-nav";
import { DownloadWin } from "@/components/download-win";
import styles from "./download.module.css";

export default function DownloadPage() {
  return (
    <>
      <SiteNav current="download" />
      <main className={styles.page}>
        <div className={styles.art} aria-label="Illustrative PreClick desktop interface">
          <div className={styles.prompt}>Check before you click.</div>
          <div className={styles.window}>
            <div className={styles.titlebar}><span>● ● ●</span> PreClick AI</div>
            <div className={styles.preview}>
              <Image src="/mark-192.png" width={64} height={64} alt="" unoptimized />
              <h2>Review a link or file</h2>
              <div className={styles.field}>https://example.com</div>
              <div className={styles.action}>Check link</div>
              <div className={styles.result}>Review the source before opening.<small>Basic checks do not guarantee safety.</small></div>
            </div>
          </div>
          <span className={styles.note}>Illustrative app preview</span>
        </div>
        <section className={styles.copy}>
          <h1>Download PreClick AI for desktop</h1>
          <p>Review suspicious links and files before opening them. Bring PreClick to your Windows PC or Mac.</p>
          <DownloadWin />
        </section>
      </main>
    </>
  );
}
