import { AppLink } from "@/components/site-nav";
import styles from "./download.module.css";
export function IPhoneInstall() {
  return <details>
    <summary className={styles.install}>Install on iPhone</summary>
    <div className={styles.installDialog}>
      <p>On your iPhone, open PreClick in Safari.</p>
      <ol><li>Tap Share (the square with an upward arrow). You may need to open the Safari menu first.</li><li>Choose Add to Home Screen.</li><li>Tap Add.</li></ol>
      <AppLink href="/">Open PreClick</AppLink>
    </div>
  </details>;
}
