import { describe, expect, it, afterEach, vi } from "vitest";
import { downloadDocument } from "../scripts/static-download.mjs";
import { countDownloads, releases } from "./release-data.mjs";

afterEach(()=>vi.unstubAllGlobals());

describe("Downloads on GitHub Pages",()=>{
  it("retains the links and instructions without starting the app runtime",()=>{
    const html = '<html><head><link rel="stylesheet" href="/main.css"><link rel="preload" as="script" href="/stale.js"><script src="/stale.js"></script></head><body>'+
      '<main><a href="'+releases+'/latest/download/PreClick-Setup.exe">Installer</a>'+
      '<section id="mac"><p data-mac-status></p><div data-mac-bar hidden></div></section>'+
      '<span data-download-count="windows"></span><span data-download-count="mac"></span>'+
      '<details id="iphone"><summary>Instructions</summary></details><section id="android"></section>'+
      '<section id="shield">VexShield · IN DEVELOPMENT</section></main><script>self.__next_f.push([])</script></body></html>';
    const result = downloadDocument(html);
    expect(result).not.toContain("stale.js");
    expect(result).toContain("main.css");
    expect(result).toContain("Installer");
    expect(result).toContain("Instructions");
    expect(result).toContain("/download-ui.js");
    for (const path of ["/latest/download/PreClick-Windows.zip", "#ask-preclick-on-windows"]) {
      expect(()=>downloadDocument(html.replace("</main>", '<a href="'+path+'">Old link</a></main>'))).toThrow(/legacy/);
    }
    expect(()=>downloadDocument("<html><body></body></html>")).toThrow(/Incomplete/);
  });
  it("counts desktop downloads separately and only links to our own published Mac release",async()=>{
    const mac = releases+"/download/macos-v1/PreClick-macOS.dmg";
    vi.stubGlobal("fetch",vi.fn(async()=>Response.json([
      {prerelease:true,assets:[{name:"PreClick-Setup.exe",download_count:100}]},
      {assets:[{name:"PreClick-Setup.exe",download_count:6},{name:"PreClick-Windows.zip",download_count:3},
        {name:"PreClick-macOS.dmg",browser_download_url:"https://example.org",download_count:12},
        {name:"PreClick-macOS.dmg",browser_download_url:mac,download_count:4}]},
      {assets:[{name:"PreClick-Setup.exe",download_count:99},{name:"PreClick-macOS.dmg",browser_download_url:mac,download_count:99}]},
    ])));
    expect(await countDownloads(new AbortController().signal)).toEqual({total:6,mac,macTotal:4});
  });
});
