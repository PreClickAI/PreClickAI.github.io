"use client";
import { useEffect, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { authClient, callbackUrl } from "@/lib/vexscan-auth";
import { SiteNav } from "@/components/site-nav";
import { ShieldCheck, Sparkles, LockKeyhole, ArrowLeft, Eye, EyeOff, Mail, KeyRound } from "lucide-react";
import styles from "./ask.module.css";
export default function AskPage() {
 const [session,setSession]=useState<Session|null>(null);
 const [ready,setReady]=useState(false);
 const [mode,setMode]=useState<"login"|"register"|"reset"|"password">("login");
 const [email,setEmail]=useState("");
 const [password,setPassword]=useState("");
 const [showPassword,setShowPassword]=useState(false);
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
 return <><SiteNav current="ask"/><main className={styles.main}><div className={styles.shell}><aside className={styles.hero}><span className={styles.eyebrow}><Sparkles size={16}/> VEXSCAN AI</span><div className={styles.orb}><ShieldCheck size={54} strokeWidth={1.4}/></div><h1>Clarity before you click.</h1><p>Meet Ask VexScan, your cybersecurity assistant.</p><div className={styles.feature}><LockKeyhole size={19}/><span>Separate AI account. Regular scans stay accessible.</span></div><div className={styles.feature}><Sparkles size={19}/><span>Multi-model assistance in development.</span></div></aside><section className={styles.panel}><span className={styles.eyebrow}>YOUR ACCOUNT</span><h2>{session&&mode!=="password"?"Welcome back":mode==="register"?"Create your account":mode==="reset"?"Reset your password":mode==="password"?"Choose a new password":"Welcome to Ask VexScan"}</h2><p className={styles.subtitle}>{session?"Manage your Ask VexScan session.":"Sign in to access your AI workspace."}</p>
 {!ready?<p role="status">Loading account…</p>:session&&mode!=="password"?<><p>Signed in as {session.user.email}</p><p>AI chat is coming in the next development phase.</p><button onClick={async()=>{const {error}=await authClient().auth.signOut();if(error)setMessage("Could not sign out. Try again.");}}>Sign out</button></>:<>
 {(mode==="login"||mode==="register")&&<button className={styles.google} disabled={busy} onClick={google}><span className={styles.googleMark} aria-hidden="true">G</span>Continue with Google</button>}
 {(mode==="login"||mode==="register")&&<div className={styles.separator}><span>or continue with email</span></div>}
 <form onSubmit={submit}>
 {mode!=="password"&&<label>Email<div className={styles.field}><Mail size={18}/><input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></div></label>}
 {mode!=="reset"&&<label>Password<div className={styles.field}><KeyRound size={18}/><input type={showPassword?"text":"password"} autoComplete={mode==="login"?"current-password":"new-password"} required minLength={mode==="login"?1:8} value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter password"/><button className={styles.eye} type="button" aria-label={showPassword?"Hide password":"Show password"} onClick={()=>setShowPassword(v=>!v)}>{showPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>}
 <button disabled={busy} type="submit">{busy?"Please wait…":mode==="login"?"Sign in":mode==="register"?"Create account":mode==="reset"?"Send reset email":"Update password"}</button>
 </form>
 {mode!=="password"&&<div className={styles.links}><button onClick={()=>{setMode(mode==="login"?"register":"login");setMessage("");}}>{mode==="login"?"Create an account":"Back to sign in"}</button><button onClick={()=>{setMode("reset");setMessage("");}}>Forgot password?</button></div>}
 </>}
 {message&&<p className={styles.message} role="status">{message}</p>}<a className={styles.back} href="/"><ArrowLeft size={16}/> Continue without AI</a></section></div></main></>;
}
