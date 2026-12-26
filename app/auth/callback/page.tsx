"use client";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/vexscan-auth";
export default function Callback() {
 const [message,setMessage] = useState("Completing sign-in…");
 useEffect(() => {
  let active = true;
  const params = new URLSearchParams(window.location.search);
  if (params.has("error")) { setMessage("Sign-in was not completed. Return to Ask VexScan and try again."); return; }
  authClient().auth.getSession().then(({data,error}) => {
   if (!active) return;
   if (error || !data.session) setMessage("No session was created. Return to Ask VexScan and try again.");
   else window.location.replace("/ask/");
  }).catch(() => { if(active) setMessage("Unable to complete sign-in."); });
  return () => { active = false; };
 },[]);
 return <main style={{maxWidth:480,margin:"80px auto",padding:24}}><h1>VexScan account</h1><p role="status">{message}</p><a href="/ask/">Return to Ask VexScan</a></main>;
}
