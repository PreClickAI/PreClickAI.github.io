"use client";

import { useState } from "react";
import { ArrowUpRight, Search, ShieldCheck } from "lucide-react";
type Alert = {title:string; source:string; day:string; link:string};
type Feed = {checked:Record<string,string>; items:Alert[]};
const date = new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",year:"numeric",timeZone:"UTC"});
function tip(title:string) {
  if (/job|work.from.home|recruit|seasonal work/i.test(title)) return "Verify the opening on the employer’s own careers page. Be cautious if someone asks you to pay to start work.";
  if (/donat|charit/i.test(title)) return "Look up the organization independently and use its own donation page.";
  if (/shop|buy|order|retail|sale|payment/i.test(title)) return "Look up the seller independently. Check the address, return policy and payment terms before entering details.";
  if (/impersonat|pretend|letter|government agency/i.test(title)) return "Use contact details from the organization’s own website to confirm who sent the request.";
  if (/crypto|investment/i.test(title)) return "Pause before moving money. Verify the firm and the person contacting you through independent sources.";
  return "Check the date and affected audience in the original advisory before acting on a forwarded warning.";
}
export function RadarFeed({feed}:{feed:Feed}) {
  const [query,setQuery]=useState("");
  const [source,setSource]=useState("All");
  const filtered=feed.items.filter(a=>(source==="All" || a.source===source) && a.title.toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <div className="feed-tools">
      <div className="filters" role="group" aria-label="Filter by source">
        {["All","FTC","IC3"].map(x=><button type="button" key={x} aria-pressed={x===source} onClick={()=>setSource(x)}>{x==="IC3"?"FBI IC3":x}</button>)}
      </div>
      <label><Search/><input value={query} type="search" placeholder="Search alerts" aria-label="Search alerts" onChange={e=>setQuery(e.target.value)} /></label>
    </div>
    <div className="feed-meta">
      <strong aria-live="polite">{filtered.length} {filtered.length===1?"advisory":"advisories"}</strong>
      <span>Last checked · {feed.checked.FTC && feed.checked.FTC===feed.checked.IC3
        ? date.format(new Date(feed.checked.FTC))+" UTC"
        : ["FTC","IC3"].map(s=>s+" "+(feed.checked[s] ? date.format(new Date(feed.checked[s]))+" UTC" : "unavailable")).join(" · ")}</span>
    </div>
    <section className="feed-list" aria-label="Advisories">
      {filtered.map(a=><article key={a.link}>
        <div className="source-label"><strong data-source={a.source}>{a.source==="IC3"?"FBI IC3":"FTC"}</strong><time dateTime={a.day}>{date.format(new Date(a.day))}</time></div>
        <div><h2><a href={a.link} target="_blank" rel="noreferrer">{a.title} <ArrowUpRight/></a></h2>
          <p><ShieldCheck/> <span><b>PreClick tip</b> · {tip(a.title)}</span></p></div>
      </article>)}
      {!filtered.length && <div className="no-matches"><h2>No matching alerts</h2><button className="pill-action" onClick={()=>{setSource("All");setQuery("");}}>Show all alerts</button></div>}
    </section>
    <p className="note-copy">A selection from the US Federal Trade Commission and FBI Internet Crime Complaint Center. Feed refreshes are scheduled twice a day and can be delayed. The last available notices stay visible during outages. <a href="/trust/">How we use these sources</a></p>
  </>;
}
