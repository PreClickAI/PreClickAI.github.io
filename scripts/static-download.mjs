import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { packageName, releases } from "../lib/release-data.mjs";

// Pages navigates with normal links. Keep the generated markup and styles for
// this route but don't boot the Next runtime, which could replace the entire
// installer page if a client chunk or an older cached build fails to hydrate.
export function downloadDocument(html) {
  const page = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<link\b[^>]*\bas="script"[^>]*>/gi, "")
    .replace("</body>",'<script type="module" src="/download-ui.js"></script></body>');
  // Fail the build rather than ship a blank shell if the framework export changes.
  for (const required of [
    'href="' + releases + '/latest/download/' + packageName + '"',
    'id="mac"', 'data-mac-status', 'data-mac-bar',
    'data-download-count="windows"', 'data-download-count="mac"', 'id="iphone"', 'id="android"',
    'href="/shield/"', '<summary', 'src="/download-ui.js"', '</main>',
  ]) {
    if (!page.includes(required)) throw new Error("Incomplete downloads document. Missing " + required);
  }
  if (/(?:PreClick|VexScan)-Windows\.zip|portable zip|set up ask (?:preclick|vexscan)|#ask-(?:preclick|vexscan)-on-windows/i.test(page))
    throw new Error("Unexpected legacy download link.");
  if (page.match(/<script\b/gi)?.length !== 1 || page.includes("self.__next_f"))
    throw new Error("Unexpected framework scripts in the static downloads document.");
  return page;
}

export function publishDownloadPage(root) {
  const html = downloadDocument(readFileSync(join(root,"download/index.html"),"utf8"));
  for (const path of ["download","downloads"]) {
    mkdirSync(join(root,path), { recursive:true });
    writeFileSync(join(root,path,"index.html"), html);
  }
  copyFileSync("scripts/download-ui.mjs",join(root,"download-ui.js"));
  copyFileSync("lib/release-data.mjs",join(root,"release-data.js"));
}
