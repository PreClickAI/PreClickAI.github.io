// Serve the OCR worker, engine and English data from the same origin as the app.
import { copyFileSync, mkdirSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { publishDownloadPage } from "./static-download.mjs";

const require = createRequire(import.meta.url);
// Use the same audited source tree for the web download and future Windows releases.
const files = readdirSync("extension").filter(file => /\.(js|mjs|json|html|css|png|txt)$/.test(file)).sort();
const archive = "../public/PreClick-Browser.zip";
if (process.platform === "win32") {
  execFileSync("tar.exe", ["-a", "-cf", archive, ...files], {cwd: "extension"});
} else {
  execFileSync("zip", ["-X", "-q", "-FS", archive, ...files], {cwd: "extension"});
}
const dir = "public/ocr";
mkdirSync(dir, { recursive: true });
for (const name of readdirSync("node_modules/tesseract.js-core")) {
  if (name.endsWith("-lstm.wasm.js") || name === "LICENSE") {
    copyFileSync("node_modules/tesseract.js-core/" + name, dir + "/" + name);
  }
}
copyFileSync("node_modules/tesseract.js/dist/worker.min.js", dir + "/worker.min.js");
copyFileSync("node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", dir + "/eng.traineddata.gz");
execFileSync(process.execPath, [require.resolve("next/dist/bin/next"), "build"], {
  stdio: "inherit",
  env: { ...process.env, NEXT_PUBLIC_PAGES: "1" },
});
publishDownloadPage("out");
