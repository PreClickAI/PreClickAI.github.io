import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const feeds = {
  FTC: ["https://consumer.ftc.gov/blog/gd-rss.xml", /^https:\/\/consumer\.ftc\.gov\/consumer-alerts\/\d{4}\/\d{2}\/[a-z0-9-]+\/?$/i],
  IC3: ["https://www.ic3.gov/PSA/RSS", /^https:\/\/www\.ic3\.gov\/PSA\/\d{4}\/PSA\d{6}(?:-\d+)?\/?$/i],
};
const phishing = "https://raw.githubusercontent.com/0xDanielLopez/phishunt-feed/main/feed.txt";
const now = new Date().toISOString();
const entities = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };
function plain(value) {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1").replace(/<[^>]*>/g, "")
    .replace(/&(#x[\da-f]+|#\d+|\w+);/ig, (s, name) => {
      if (!name.startsWith("#")) return entities[name] ?? s;
      const n = name[1] === "x" ? parseInt(name.slice(2), 16) : Number(name.slice(1));
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
    }).replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim();
}

// Read only the fixed fields used in the two official feeds. Never follow links from the feed.
export function parseAlerts(xml, source) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) return [];
  const found = new Map();
  for (const [,item] of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const title = plain(item.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? "");
    const link = plain(item.match(/<link>([^<]*)<\/link>/i)?.[1] ?? "");
    const raw = plain(item.match(/<pubDate>(.*?)<\/pubDate>/i)?.[1] ?? "");
    const date = Date.parse(raw.includes("|") ? raw.split("|")[0].trim()+" 12:00 UTC" : raw);
    if (!title || title.length>245 || !feeds[source][1].test(link) || !Number.isFinite(date) || date > Date.now()+86400000) continue;
    found.set(link,{source,title,link,day:new Date(date).toISOString().slice(0,10)});
  }
  return [...found.values()].slice(0,24);
}

export function fingerprints(raw) {
  const hashes = new Set();
  for (const entry of raw.split(/\r?\n/)) {
    if (entry.length>4096 || !entry.trim() || entry.startsWith("#")) continue;
    try {
      const url = new URL(entry.includes("://") ? entry.trim() : "https://"+entry.trim());
      const host = url.hostname.toLowerCase().replace(/\.$/,"");
      if (!/^https?:$/.test(url.protocol) || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(host) || host.length>253) continue;
      hashes.add(createHash("sha256").update(host).digest("hex"));
    } catch { /* Invalid records are dropped. */ }
  }
  return [...hashes].sort();
}

async function get(url) {
  const response = await fetch(url,{
    headers:{"User-Agent":"PreClick-Radar/1.0 (+https://preclickai.github.io/trust/)"},
    signal:AbortSignal.timeout(17000), redirect:"error"
  });
  if (!response.ok || !response.body) throw new Error("HTTP "+response.status);
  let size=0;
  const chunks=[];
  for await (const chunk of response.body) {
    if ((size+=chunk.length)>4000000) throw new Error("Unexpected feed size");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function refresh() {
  const file="public/radar.json";
  let prev={checked:{},items:[]};
  try { prev=JSON.parse(readFileSync(file,"utf8")); } catch { /* First build. */ }
  const checked={};
  const groups=await Promise.all(Object.entries(feeds).map(async ([source,[url,allowed]])=>{
    try {
      const items=parseAlerts(await get(url),source);
      if (!items.length) throw new Error("No validated entries");
      checked[source]=now;
      console.log(source,items.length,"validated notices");
      return items;
    } catch (error) {
      console.warn(source,"unavailable, keeping dated notices.",error.message);
      let backup=prev;
      try {
        const last=JSON.parse(await get("https://preclickai.github.io/radar.json"));
        if (last.checked[source]>prev.checked[source] && Array.isArray(last.items)) backup=last;
      } catch { /* The repository also carries a fallback. */ }
      checked[source]=backup.checked[source] || "";
      return backup.items.filter(x=>x.source===source && typeof x.title==="string" && allowed.test(x.link) && /^\d{4}-\d{2}-\d{2}$/.test(x.day)).slice(0,24);
    }
  }));
  const items=groups.flat().sort((a,b)=>b.day.localeCompare(a.day));
  if (!items.length) throw new Error("No valid alert sources or backup.");
  writeFileSync(file,JSON.stringify({checked,items},null,2)+"\n");
  let hosts=[];
  try {
    hosts=fingerprints(await get(phishing));
    if (hosts.length<10 || hosts.length>60000) throw new Error("Unexpected list size");
    console.log(hosts.length, "distinct hostname fingerprints");
  } catch {
    console.warn("Phishunt unavailable. Marking reputation checks unavailable.");
    hosts=[];
  }
  writeFileSync("public/reputation.json", JSON.stringify({checked:hosts.length?now:null,hosts}));
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) await refresh();
