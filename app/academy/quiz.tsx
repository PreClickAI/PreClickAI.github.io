"use client";
import { useState } from "react";
import { ArrowRight, CheckCircle2, RefreshCcw, Lightbulb } from "lucide-react";

const questions=[
  {topic:"Sign-in codes",text:"Your bank’s fraud team texts, “Reply with the code we just sent to cancel a payment.”",answers:["Send the code quickly","Call the number on my bank card"],correct:1,why:"A verification code may authorize someone else’s sign-in. Contact the bank independently, even if the message appears in a familiar thread."},
  {topic:"QR stickers",text:"A parking meter has a payment QR sticker pasted over another code.",answers:["Check the operator’s official app","Trust the sticker if the page has a lock icon"],correct:0,why:"A QR code can hide a substituted address. An encrypted connection can still lead to someone impersonating the parking service."},
  {topic:"Unexpected downloads",text:"A classmate sends a file named study-guide.pdf.exe. It has a familiar PDF icon.",answers:["Open it because I recognize the sender","Check with the classmate separately"],correct:1,why:"The final extension indicates an executable. Icons can mislead, and a familiar account can be compromised. Leave the file closed."},
  {topic:"Job offers",text:"A recruiter promises remote work and sends a check. They want some money sent back to a supplier.",answers:["Stop and verify the job independently","Send the difference once the bank shows a balance"],correct:0,why:"Funds may appear before a fake check is discovered. Look for the job on the employer’s own site and contact them directly."},
  {topic:"Lookalike links",text:"A button says school.example, but its destination is school.example.signin.invalid.",answers:["Open it because the school name is there","Use my saved school bookmark"],correct:1,why:"Extra words to the left of the actual domain can make an unrelated site look familiar. A trusted bookmark avoids the misleading link."}
];
export function Quiz(){
  const [step,setStep]=useState(0);
  const [pick,setPick]=useState<number|null>(null);
  const [score,setScore]=useState(0);
  const q=questions[step];
  if(!q) return <section className="paper quiz" aria-live="polite"><CheckCircle2/><h2>{score} of {questions.length} first choices correct</h2><p>Try the scenarios with someone in your family. Compare the clues you each noticed.</p><button className="pill-action" onClick={()=>{setStep(0);setScore(0);setPick(null);}}><RefreshCcw/> Start over</button></section>;
  return <section className="paper quiz">
    <div className="quiz-header"><strong>{q.topic}</strong><span>{step+1} / {questions.length}</span></div>
    <progress value={step+(pick===null?0:1)} max={questions.length} aria-label="Quiz progress"/>
    <h2>{q.text}</h2>
    {q.answers.map((a,i)=><button className="choice" key={a} disabled={pick!==null} data-result={pick===null?"":q.correct===i?"yes":pick===i?"no":""} onClick={()=>{setPick(i);if(i===q.correct)setScore(score+1);}}>{a}</button>)}
    {pick!==null && <div role="status"><h3><Lightbulb/> {pick===q.correct?"Good call":"Here’s the safer choice"}</h3>
      <p>{q.why}</p><button className="pill-action" onClick={()=>{setStep(step+1);setPick(null);}}>{step===questions.length-1?"See results":"Next scenario"}<ArrowRight/></button>
    </div>}
  </section>;
}
