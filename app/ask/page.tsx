"use client";
import { useEffect, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { authClient, callbackUrl } from "@/lib/vexscan-auth";
import { SiteNav } from "@/components/site-nav";
import styles from "./ask.module.css";
export default function AskPage() {
 const [session,setSession]=useState<Session|null>(null);
 const [ready,setReady]=useState(false);
 const [mode,setMode]=useState<"login"|"register"|"reset"|"password">("login");
 const [email,setEmail]=useState("");
 const [password,setPassword]=useState("");
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 useEffect(()=>{
  const client=authClient();
  const {data:{subscription}}=client.auth.onAuthStateChange((event,s)=>{
   setSession(s); setReady(true);
   if(event==="PASSWORD_RECOVERY") setMode("password");
  });
  return ()=>subscription.unsubscribe();
 },[]);
 async function google(){
  setBusy(true);setMessage("");
  try { const {error}=await authClient().auth.signInWithOAuth({provider:"google",options:{redirectTo:callbackUrl}}); if(error) throw error; }
  catch {setMessage("Google sign-in could not start. Try again.");}
  finally {setBusy(false);}
 }
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setMessage("");
  try {
   const auth=authClient().auth;
   const result=mode==="password"?await auth.updateUser({password}):mode==="reset"?await auth.resetPasswordForEmail(email,{redirectTo:"https://vexscan.github.io/ask/"}):mode==="register"?await auth.signUp({email,password,options:{emailRedirectTo:callbackUrl}}):await auth.signInWithPassword({email,password});
   if(result.error) throw result.error;
   if(mode==="register"||mode==="reset") setMessage("Check your email for the next step.");
   if(mode==="password"){setMode("login");setMessage("Password updated.");}
   setPassword("");
  } catch {setMessage("Unable to complete the request. Check your details or try again later.");}
  finally {setBusy(false);}
 }
 return <><SiteNav current="ask"/><main className={styles.main}><section className={styles.panel}><span className={styles.eyebrow}>VEXSCAN AI</span><h1>Ask VexScan</h1><p>Your cybersecurity assistant. Regular scans never require an account.</p>
 {!ready?<p role="status">Loading account…</p>:session&&mode!=="password"?<><p>Signed in as {session.user.email}</p><p>AI chat is coming in the next development phase.</p><button onClick={async()=>{const {error}=await authClient().auth.signOut();if(error)setMessage("Could not sign out. Try again.");}}>Sign out</button></>:<>
 {mode!=="password"&&<button className={styles.google} disabled={busy} onClick={google}>Continue with Google</button>}
 <form onSubmit={submit}>
 {mode!=="password"&&<label>Email<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>}
 {mode!=="reset"&&<label>Password<input type="password" autoComplete={mode==="login"?"current-password":"new-password"} required minLength={mode==="login"?1:8} value={password} onChange={e=>setPassword(e.target.value)}/></label>}
 <button disabled={busy} type="submit">{busy?"Please wait…":mode==="login"?"Sign in":mode==="register"?"Create account":mode==="reset"?"Send reset email":"Update password"}</button>
 </form>
 {mode!=="password"&&<div className={styles.links}><button onClick={()=>{setMode(mode==="login"?"register":"login");setMessage("");}}>{mode==="login"?"Create an account":"Back to sign in"}</button><button onClick={()=>{setMode("reset");setMessage("");}}>Forgot password?</button></div>}
 </>}
 <p role="status">{message}</p><a href="/">Continue without AI</a></section></main></>;
}
