const item = id => document.getElementById(id);
const [tab,documentId,token] = location.hash.slice(1).split("/");
const request = type => chrome.tabs.sendMessage(Number(tab),{type,token},{documentId});
const cancel = item("cancel");
const proceed = item("resume");
function expired() {
  item("title").textContent="Review expired";
  item("note").textContent="The link was not opened. Check the source page again if needed.";
  proceed.hidden=true;
  cancel.textContent="Close";
}
cancel.onclick=()=>{ request("discard").catch(()=>{}); window.close(); };
document.addEventListener("keydown",event=>{ if (event.key==="Escape") cancel.click(); });
async function openReview() {
  const risk=await request("preview");
  if (!risk?.score || !risk.host) return expired();
  item("name").textContent=risk.host;
  item("level").textContent=risk.score+"/5";
  for (const message of risk.reasons) {
    const li=document.createElement("li");
    li.textContent=message;
    item("reasons").append(li);
  }
  [...item("meter").children].slice(0,risk.score).forEach(x=>x.style.background=risk.score>=4?"#ed594d":"#efaa37");
  item("card").hidden=false;
  proceed.disabled=false;
  cancel.focus();
  proceed.onclick=async event=>{
    if (!event.isTrusted) return;
    proceed.disabled=true;
    try {
      const result=await request("approve");
      const url=new URL(result.url);
      if (!/^https?:$/.test(url.protocol) || url.hostname.toLowerCase().replace(/\.$/,"")!==risk.host) return expired();
      await chrome.tabs.create({url:url.href, active:true, windowId:(await chrome.tabs.get(Number(tab))).windowId});
      window.close();
    } catch { expired(); }
  };
}
openReview().catch(expired);
