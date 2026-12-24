import { describe, expect, it, afterEach, vi } from "vitest";
import { downloadDocument } from "../scripts/static-download.mjs";
import { countDownloads, packageName, releases } from "./release-data.mjs";

afterEach(()=>vi.unstubAllGlobals());

describe("Downloads on GitHub Pages",()=>{
  it("uses the current VexScan release repository and installer",()=>{
    expect(releases).toBe("https://github.com/VexScan/vexscan.github.io/releases");
    expect(packageName).toBe("VexScan-Setup.exe");
  });
  it("retains the links and instructions without starting the app runtime",()=>{
    const html = '<html><head><link rel="stylesheet" href="/main.css"><link rel="preload" as="script" href="/stale.js"><script src="/stale.js"></script></head><body>'+
      '<main><a href="'+releases+'/latest/download/VexScan-Setup.exe">Installer</a>'+
      '<section id="mac"><p data-mac-status></p><div data-mac-bar hidden></div></section>'+
      '<span data-download-count="windows"></span><span data-download-count="mac"></span>'+
      '<details id="iphone"><summary>Instructions</summary></details><section id="android"></section>'+
      '<a href="/shield/">Shield</a></main><script>self.__next_f.push([])</script></body></html>';
    const result = downloadDocument(html);
    expect(result).not.toContain("stale.js");
    expect(result).toContain("main.css");
    expect(result).toContain("Installer");
    expect(result).toContain("Instructions");
    expect(result).toContain("/download-ui.js");
    for (const path of ["/latest/download/VexScan-Windows.zip", "/latest/download/PreClick-Windows.zip", "#ask-preclick-on-windows", "#ask-vexscan-on-windows"]) {
      expect(()=>downloadDocument(html.replace("</main>", '<a href="'+path+'">Old link</a></main>'))).toThrow(/legacy/);
    }
    expect(()=>downloadDocument("<html><body></body></html>")).toThrow(/Incomplete/);
  });
  it("counts desktop downloads separately and only links to our own published Mac release",async()=>{
    const mac = releases+"/download/macos-v1/VexScan-macOS.dmg";
    vi.stubGlobal("fetch",vi.fn(async()=>Response.json([
      {prerelease:true,assets:[{name:"VexScan-Setup.exe",download_count:100}]},
      {assets:[{name:"VexScan-Setup.exe",download_count:6},{name:"PreClick-Windows.zip",download_count:3},{name:"PreClick-Setup.exe",download_count:5},
        {name:"VexScan-macOS.dmg",browser_download_url:"https://example.org",download_count:12},
        {name:"VexScan-macOS.dmg",browser_download_url:mac,download_count:4}]},
    ])));
    expect(await countDownloads(new AbortController().signal)).toEqual({total:14,mac,macTotal:4});
    expect(fetch).toHaveBeenCalledWith("https://api.github.com/repos/VexScan/vexscan.github.io/releases?per_page=100&page=1",expect.anything());
  });
});
