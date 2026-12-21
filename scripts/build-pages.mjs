// Serve the OCR worker, engine and English data from the same origin as the app.
import { copyFileSync, mkdirSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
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
