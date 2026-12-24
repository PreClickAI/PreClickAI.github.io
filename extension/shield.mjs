// Register only after a user grants site access in the toolbar. The download check is independent.
const sites = ["https://*/*","http://*/*"];
// Keep registration IDs stable when users reload an existing unpacked extension.
const scriptId="preclick-link-review";
const alarm="preclick-radar";
const origin="https://vexscan.github.io";
let queueSync=Promise.resolve();
async function sync() {
  const linksEnabled=await chrome.permissions.contains({origins:sites});
  const registered=await chrome.scripting.getRegisteredContentScripts({ids:[scriptId]});
  if (linksEnabled && !registered.length) {
    await chrome.scripting.registerContentScripts([{
      id:scriptId,js:["link-rules.js","guard.js"],matches:sites,
      persistAcrossSessions:true,runAt:"document_start",allFrames:false,
    }]);
  } else if (!linksEnabled && registered.length) {
    await chrome.scripting.unregisterContentScripts({ids:[scriptId]});
  }
  await chrome.storage.local.set({linksEnabled});
  const alerts=await chrome.permissions.contains({permissions:["notifications"]});
  if (alerts) {
    if (!(await chrome.alarms.get(alarm))) {
      await chrome.alarms.create(alarm,{periodInMinutes:360});
      await pollRadar();
    }
  } else {
    await chrome.alarms.clear(alarm);
    await chrome.storage.local.remove(["seenNotices","radarChecked","radarUnavailable"]);
    await chrome.notifications?.clear("radar-news").catch(()=>{});
  }
  return {linksEnabled,alerts};
}
function schedule() {
  queueSync=queueSync.catch(()=>{}).then(sync);
  return queueSync;
}
chrome.permissions.onAdded.addListener(schedule);
chrome.permissions.onRemoved.addListener(schedule);
chrome.runtime.onInstalled.addListener(schedule);
chrome.runtime.onStartup.addListener(schedule);
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if (sender.id!==chrome.runtime.id) return;
  if (message.type==="settings" && sender.url?.split("?")[0]===chrome.runtime.getURL("review.html")) {
    schedule().then(reply,()=>reply(null));
    return true;
  }
  if (message.type!=="review-link" || sender.tab?.incognito || !sender.tab?.id || !sender.documentId ||
      sender.frameId!==0 || !/^[a-f0-9]{32}$/.test(message.token)) return;
  const fragment=[sender.tab.id,sender.documentId,message.token].join("/");
  chrome.windows.create({url:chrome.runtime.getURL("link.html")+"#"+fragment,
    type:"popup",width:464,height:565,focused:true}).then(()=>reply(true),()=>reply(false));
  return true;
});

async function pollRadar() {
  if (!await chrome.permissions.contains({permissions:["notifications"]})) return;
  try {
    const res=await fetch(origin+"/radar.json",{credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",
      cache:"no-store",signal:AbortSignal.timeout(9000)});
    if (!res.ok) throw new Error();
    const {items}=await res.json();
    const ids=items.map(x=>x.link).filter(url=>/^https:\/\/(consumer\.ftc\.gov\/consumer-alerts|www\.ic3\.gov\/PSA)\//.test(url)).slice(0,50);
    if (!ids.length) throw new Error();
    if (!await chrome.permissions.contains({permissions:["notifications"]})) return;
    const {seenNotices}=await chrome.storage.local.get("seenNotices");
    const count=seenNotices ? ids.filter(id=>!seenNotices.includes(id)).length : 0;
    if (count) {
      await chrome.notifications.create("radar-news",{type:"basic",title:"VexScan Scam Radar",iconUrl:"icon.png",
        message:count===1?"One new public alert. Open Radar to review it.":count+" new public alerts. Open Radar to review them."});
    }
    await chrome.storage.local.set({seenNotices:[...new Set([...ids,...(seenNotices||[])])].slice(0,100),radarChecked:Date.now(),radarUnavailable:false});
  } catch { await chrome.storage.local.set({radarUnavailable:true}); }
}
chrome.alarms.onAlarm.addListener(a=>{ if (a.name===alarm) pollRadar(); });
chrome.notifications?.onClicked.addListener(id=>{
  if (id==="radar-news") chrome.tabs.create({url:origin+"/radar/"});
});
