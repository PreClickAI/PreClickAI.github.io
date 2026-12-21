"use client";
import { useRef } from "react";
import styles from "./download.module.css";
export function IPhoneInstall() {
  const dialog = useRef<HTMLDialogElement>(null);
  return <>
    <button className={styles.install} type="button" onClick={() => dialog.current?.showModal()}>Install on iPhone</button>
    <dialog ref={dialog} className={styles.installDialog} aria-labelledby="install-title">
      <h2 id="install-title">Add PreClick to your Home Screen</h2>
      <p>On your iPhone, open PreClick in Safari.</p>
      <ol><li>Tap Share (the square with an upward arrow). You may need to open the Safari menu first.</li><li>Choose Add to Home Screen.</li><li>Tap Add.</li></ol>
      <p>Apple requires these confirmation steps.</p>
      <a href="/">Open PreClick</a>
      <button type="button" onClick={() => dialog.current?.close()}>Close</button>
    </dialog>
  </>;
}
