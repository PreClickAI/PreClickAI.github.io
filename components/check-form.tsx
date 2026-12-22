"use client";

import { useRef, useState } from "react";
import { Tabs } from "@base-ui/react/tabs";
import {
  AlertCircle, ArrowRight, Check, Clipboard, Copy, FileText, Globe, Image as ImageIcon,
  Link2, LoaderCircle, LockKeyhole, MessageSquareText, QrCode, ShieldCheck, UploadCloud, X,
} from "lucide-react";
import { VerdictCard } from "@/components/verdict-card";
import { makeLabel, type HistoryKind } from "@/lib/history";
import { classifyQrPayload, decodeQrFile, type QrKind } from "@/lib/qr";
import { historyActions } from "@/lib/use-history";
import { localMode } from "@/lib/mode";
import type { VerdictResult } from "@/lib/verdict";

const TABS = [
  { key: "url", label: "Link", icon: Link2 },
  { key: "text", label: "Message", icon: MessageSquareText },
  { key: "qr", label: "QR code", icon: QrCode },
  { key: "image", label: "Screenshot", icon: ImageIcon },
  { key: "file", label: "File", icon: FileText },
] as const;
const QR_KIND: Record<QrKind, string> = { url: "Website", text: "Text", wifi: "Wi-Fi details", contact: "Contact", other: "App action" };
const PROMPTS = {
  url: "Website link", text: "Message or email", qr: "QR code image", image: "Screenshot", file: "File to check",
};
const ACTION = { url: "Check link", text: "Check message", qr: "Check QR code", image: "Check screenshot", file: "Check file" };
const EXAMPLE = { url: "http://account.example/verify", text: "Urgent! Your account has been locked. Verify your identity immediately by sending us your verification code." };
const PRIVACY = {
  url: localMode ? "We check the link without opening it." : "We check the address without visiting the site.",
  text: localMode ? "Your message stays in this browser." : "Remove any private information before checking.",
  qr: "The QR image stays on this device. Links are never opened.",
  image: localMode ? "Only English text in the image is checked, on your device." : "This image will be sent for AI analysis.",
  file: localMode ? "Local name and header check only. Use antivirus for a full scan." : "Files stay in memory. Only a fingerprint is sent to VirusTotal.",
};

function FilePicker({ value, pick, kind }: { value: File | null; pick: (file: File | null) => void; kind: "image" | "qr" | "file" }) {
  const [over, setOver] = useState(false);
  const isFile = kind === "file";
  return (
    <label className="picker" data-drag={over} onDragOver={e => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)} onDrop={e => {
        e.preventDefault(); setOver(false); if (e.dataTransfer.files[0]) pick(e.dataTransfer.files[0]);
      }}>
      {value ? <FileText /> : <UploadCloud />}
      <strong>{value ? value.name : "Choose " + (isFile ? "a file" : "an image") + " or drop it here"}</strong>
      <small>{value ? `${(value.size / 1048576).toFixed(2)} MB · Select to replace`
        : isFile ? `Up to ${localMode ? 500 : 20} MB` : "PNG, JPEG, WebP or GIF · Up to 5 MB"}</small>
      <input type="file" className="sr-only" aria-label={PROMPTS[kind]}
        accept={isFile ? undefined : "image/png,image/jpeg,image/webp,image/gif"}
        onChange={e => { if (e.target.files?.[0]) pick(e.target.files[0]); e.target.value = ""; }} />
    </label>
  );
}

function QrDestination({ payload }: { payload: string }) {
  const [copyState, setCopyState] = useState("Copy");
  const { kind } = classifyQrPayload(payload);
  return (
    <div className="destination">
      <strong>QR content · {QR_KIND[kind]}</strong>
      <p className="break-all font-mono select-all">{payload}</p>
      <button type="button" onClick={async () => {
        try { await navigator.clipboard.writeText(payload); setCopyState("Copied"); }
        catch { setCopyState("Select the text to copy it"); }
      }}>{copyState === "Copied" ? <Check /> : <Copy />}{copyState}</button>
    </div>
  );
}

async function post(path: string, data: FormData | object) {
  const init = data instanceof FormData ? { body: data } : { body: JSON.stringify(data), headers: { "Content-Type": "application/json" } };
  const response = await fetch("/api/analyze/" + path, { ...init, method: "POST" });
  if (response.status === 413) throw new Error("That upload exceeds the server’s size limit.");
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Please try again.");
  return result as VerdictResult;
}

export function CheckForm() {
  const [tab, setTab] = useState<HistoryKind>("url");
  const [values, setValues] = useState({ url: "", text: "" });
  const [files, setFiles] = useState<Record<"file" | "image" | "qr", File | null>>({ file: null, image: null, qr: null });
  const [context, setContext] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [payload, setPayload] = useState("");
  const [result, setResult] = useState<VerdictResult | null>(null);
  const output = useRef<HTMLDivElement>(null);
  const isText = tab === "url" || tab === "text";

  function reset() {
    setPayload(""); setError(""); setResult(null);
  }
  function edit(key: "url" | "text", value: string) {
    reset(); setValues(old => ({ ...old, [key]: value }));
  }
  function focusField(key: "url" | "text") {
    document.getElementById(key)?.focus();
  }
  async function paste(key: "url" | "text") {
    try { edit(key, await navigator.clipboard.readText()); }
    catch { setError("Clipboard access is off. Paste directly into the field."); }
    focusField(key);
  }

  async function check() {
    if (busy) return;
    reset();
    if (isText ? !values[tab].trim() : !files[tab]) {
      if (isText) focusField(tab);
      setError(isText ? (tab === "url" ? "Paste a web address to check." : "Paste a message to check.") : "Choose a file first.");
      return;
    }
    setBusy("Checking…");
    try {
      const local = localMode ? await import("@/lib/on-device") : null;
      let verdict: VerdictResult;
      let label: string;
      let address = "";
      if (tab === "qr") {
        const raw = await decodeQrFile(files.qr!);
        setPayload(raw);
        const { kind, value } = classifyQrPayload(raw);
        const type = kind === "url" ? "url" : "text";
        if (type === "url") address = value;
        label = kind === "url" ? value : QR_KIND[kind] + " QR code";
        verdict = local ? local.checkWords(type, value)
          : await post(type, { [type]: value, context: `QR code (${kind}). ${context}` });
      } else if (tab === "image" || tab === "file") {
        const file = files[tab]!;
        label = file.name;
        if (local) {
          verdict = tab === "image" ? await local.checkScreenshot(file, setBusy) : await local.checkFile(file, setBusy);
        } else {
          const data = new FormData();
          data.set(tab, file); data.set("context", context);
          verdict = await post(tab, data);
        }
      } else {
        label = values[tab].trim();
        if (tab === "url") address = label;
        verdict = local ? local.checkWords(tab, label) : await post(tab, { [tab]: label, context });
      }
      if (local && address) {
        verdict = await (await import("@/lib/reputation")).checkReputation(address, verdict);
        try {
          const parsed = new URL(/^https?:\/\//i.test(address) ? address : "https://" + address);
          label = parsed.hostname || "Web link";
        } catch { label = "Unrecognized address"; }
      }
      setResult(verdict);
      historyActions.add({ kind: tab, label: makeLabel(tab, label), verdict });
      requestAnimationFrame(() => output.current?.scrollIntoView({ block: "nearest" }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="scanner">
      <form className="scan-panel" onSubmit={e => { e.preventDefault(); void check(); }} aria-busy={!!busy}>
        <Tabs.Root value={tab} onValueChange={v => { if (!busy) { reset(); setTab(v as HistoryKind); } }}>
          <Tabs.List className="scan-tabs" aria-label="Choose what to check">
            {TABS.map(({ key, icon: Icon, label }) =>
              <Tabs.Tab key={key} value={key} disabled={!!busy} className="scan-tab"><Icon /><span>{label}</span></Tabs.Tab>)}
          </Tabs.List>
          <fieldset disabled={!!busy} className="scan-body">
            {TABS.map(({ key }) => key === tab && (
              <Tabs.Panel value={key} key={key} className="scan-content">
                {key === "url" || key === "text" ? <>
                  <div className="field-heading">
                    <label htmlFor={key}>{PROMPTS[key]}</label>
                    <button type="button" className="example" onClick={() => { edit(key, EXAMPLE[key]); focusField(key); }}>Try an example <ArrowRight /></button>
                  </div>
                  <div className={key === "url" ? "entry address" : "entry message"}>
                    {key === "url" ? <>
                      <Globe aria-hidden="true" />
                      <input id="url" type="text" inputMode="url" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
                        placeholder="Paste a link here…" value={values.url} onChange={e => edit("url", e.target.value)} />
                    </> : <textarea id="text" rows={4} value={values.text} placeholder="Paste the message or email here…" onChange={e => edit("text", e.target.value)} />}
                    {values[key] ? <button type="button" className="tool clear" aria-label="Clear" onClick={() => { edit(key, ""); focusField(key); }}><X /></button>
                      : <button type="button" className="tool" onClick={() => paste(key)}><Clipboard /> Paste</button>}
                  </div>
                </> : <FilePicker value={files[key]} kind={key} pick={f => { reset(); setFiles({ ...files, [key]: f }); }} />}
              </Tabs.Panel>
            ))}
            {!localMode && <details className="context">
              <summary>Add context (optional)</summary>
              <textarea aria-label="How did you get it?" value={context} placeholder="How did you get it?" rows={2} onChange={e => { reset(); setContext(e.target.value); }} />
            </details>}
            {error && <div role="alert" className="form-error"><AlertCircle />{error}</div>}
            <button className="check-button" type="submit" disabled={!!busy} aria-live="polite">
              {busy ? <LoaderCircle className="animate-spin" /> : <ShieldCheck />}{busy || ACTION[tab]}
            </button>
          </fieldset>
        </Tabs.Root>
      </form>
      <p className={tab === "url" && localMode ? "sr-only" : "privacy"}><LockKeyhole />{PRIVACY[tab]}</p>
      <div ref={output} className="check-output" aria-live="polite">
        {payload && <QrDestination payload={payload} />}
        {result && <VerdictCard verdict={result} qr={tab === "qr"} />}
      </div>
    </div>
  );
}
