import { describe, expect, it } from "vitest";
import "../extension/link-rules.js";
import { parseAlerts, fingerprints } from "../scripts/radar.mjs";
import { compareHost } from "./reputation";

const inspect = (globalThis as unknown as {preclickInspectLink:(link:string,label?:string,from?:string)=>{score:number;host:string;reasons:string[]}|null}).preclickInspectLink;

describe("Shield click decisions",()=>{
  it("leaves ordinary navigation and unsupported schemes alone",()=>{
    expect(inspect("https://example.org/help","More details")).toBeNull();
    expect(inspect("mailto:user@example.org")).toBeNull();
    expect(inspect("https://www.example.org","example.org")).toBeNull();
    expect(inspect("https://www.google.co.uk/","Search")).toBeNull();
    expect(inspect("https://login.microsoftonline.com/")).toBeNull();
    expect(inspect("http://127.0.0.1/read","Read more","127.0.0.1")).toBeNull();
  });
  it("flags mismatched display addresses without putting arguments in a warning",()=>{
    const risk=inspect("https://other.example/path?secret=demo","https://example.org");
    expect(risk?.host).toBe("other.example");
    expect(risk?.score).toBe(4);
    expect(JSON.stringify(risk)).not.toContain("secret");
  });
  it("recognizes disguised logins, short links and program downloads",()=>{
    expect(inspect("https://example.org@other.example/")?.score).toBe(5);
    expect(inspect("https://bit.ly/example")?.score).toBe(2);
    expect(inspect("https://paypal.example.org/")?.score).toBe(4);
    expect(inspect("https://paypal-verify.example/")?.score).toBe(4);
    expect(inspect("http://example.org/login")?.score).toBe(4);
    expect(inspect("https://example.org/demo.pdf.exe")?.score).toBe(3);
  });
});
describe("Scam Radar intake",()=>{
  const ftc="<item><title>Example &amp; notice</title><link>https://consumer.ftc.gov/consumer-alerts/2025/12/example</link><pubDate>December 21, 2025 | 8:12AM</pubDate></item>";
  it("handles both publishers and deduplicates links",()=>{
    expect(parseAlerts(ftc+ftc,"FTC")).toMatchObject([{day:"2025-12-21",title:"Example & notice"}]);
    const fbi="<item><title>Example</title><link>https://www.ic3.gov/PSA/2025/PSA251217</link><pubDate>Wed, 17 Dec 2025 17:00:00 -05:00</pubDate></item>";
    expect(parseAlerts(fbi,"IC3")).toHaveLength(1);
  });
  it("rejects untrusted hosts, foreign entries, markup declarations and invalid dates",()=>{
    expect(parseAlerts(ftc.replace(".gov/",".gov.example/"),"FTC")).toEqual([]);
    expect(parseAlerts(ftc,"IC3")).toEqual([]);
    expect(parseAlerts("<!DOCTYPE rss>"+ftc,"FTC")).toEqual([]);
    expect(parseAlerts(ftc.replace("December 21, 2025","invalid"),"FTC")).toEqual([]);
  });
});
describe("On-device exact hostname reputation",()=>{
  const hosts=fingerprints("https://shop.example/path/one\nshop.example.\nhttps://shop.example/two\n# comment\nfile:///test\n");
  const snapshot={hosts,checked:"2026-01-01T00:00:00Z"};
  const now=Date.parse(snapshot.checked);
  it("retains only a digest and reports an exact host match as a warning",async()=>{
    expect(hosts).toHaveLength(1);
    expect(hosts[0]).toMatch(/^[a-f0-9]{64}$/);
    expect((await compareHost("SHOP.example.",snapshot,now)).level).toBe("suspicious");
    expect((await compareHost("another.shop.example",snapshot,now)).level).toBe("safe");
  });
  it("does not use stale or empty data",async()=>{
    await expect(compareHost("shop.example",snapshot,now+49*3600000)).rejects.toThrow();
    await expect(compareHost("shop.example",{...snapshot,hosts:[]},now)).rejects.toThrow();
  });
});
