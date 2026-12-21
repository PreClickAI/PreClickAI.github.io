"use client";
import { useState } from "react";
import { AlertCircle, Check, Copy, FileText, Image as ImageIcon, Link2, Loader2, MessageSquareText, Paperclip, QrCode } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { VerdictCard } from "@/components/verdict-card";
import { makeLabel, type HistoryKind } from "@/lib/history";
import { classifyQrPayload, decodeQrFile, type QrKind } from "@/lib/qr";
import { historyActions } from "@/lib/use-history";
import type { VerdictResult } from "@/lib/verdict";

type Tab = "url" | "text" | "image" | "file" | "qr";

const TABS = [
  { key: "url", label: "Link", icon: Link2 },
  { key: "text", label: "Message", icon: MessageSquareText },
  { key: "qr", label: "QR code", icon: QrCode },
  { key: "image", label: "Screenshot", icon: ImageIcon },
  { key: "file", label: "File", icon: FileText },
] as const;

const QR_KIND_NOTE: Record<QrKind, string> = {
  url: "Web address",
  text: "Plain text, not a web link",
  wifi: "Wi-Fi network details, not a web link",
  contact: "Contact card, not a web link",
  other: "App action (call, text, email, payment...), not a web link",
};

const size = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

function FilePicker({ file, onPick, accept, hint }: { file: File | null; onPick: (f: File | null) => void; accept?: string; hint: string }) {
  return (
    <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed p-8 text-center text-sm transition-colors hover:bg-muted/50">
      <Paperclip className="size-6 text-muted-foreground" />
      {file ? (
        <span className="font-medium">{file.name} <span className="font-normal text-muted-foreground">({size(file.size)})</span></span>
      ) : (
        <span className="text-muted-foreground">{hint}</span>
      )}
      <input type="file" accept={accept} className="sr-only" onChange={(e) => onPick(e.target.files?.[0] ?? null)} />
    </label>
  );
}

function QrDestination({ payload }: { payload: string }) {
  const [copied, setCopied] = useState(false);
  const { kind } = classifyQrPayload(payload);
  async function copy() {
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  }
  return (
    <div className="rounded-lg border bg-muted/40 p-3 text-sm">
      <p className="text-xs font-medium text-muted-foreground">Where this QR code leads (not opened) · {QR_KIND_NOTE[kind]}</p>
      <p className="mt-1 break-all font-mono select-all">{payload}</p>
      <Button variant="outline" size="sm" className="mt-2" onClick={copy}>
        {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
}

export function CheckForm() {
  const [tab, setTab] = useState<Tab>("url");
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [qr, setQr] = useState<File | null>(null);
  const [qrPayload, setQrPayload] = useState<string | null>(null);
  const [context, setContext] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ verdict: VerdictResult; fromQr: boolean } | null>(null);

  const empty = tab === "image" ? !image : tab === "file" ? !file : tab === "qr" ? !qr : !(tab === "url" ? url : text).trim();

  async function post(path: string, init: RequestInit) {
    const res = await fetch(`/api/analyze/${path}`, init);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Something went wrong.");
    return data as VerdictResult;
  }
  const json = (body: object): RequestInit => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

  async function check() {
    setBusy(true); setError(""); setResult(null);
    const current = tab;
    try {
      let verdict: VerdictResult;
      let label: string;
      if (current === "qr") {
        // Decoded on this device; the picture is never uploaded. The address is only analyzed, never opened.
        const payload = await decodeQrFile(qr!);
        setQrPayload(payload);
        const { kind: qrKind, value } = classifyQrPayload(payload);
        const ctx = `Scanned from a QR code (decoded payload type: ${qrKind}). ${context}`.trim();
        verdict = await post(qrKind === "url" ? "url" : "text", json(qrKind === "url" ? { url: value, context: ctx } : { text: value, context: ctx }));
        label = payload;
      } else if (current === "image" || current === "file") {
        const f = (current === "image" ? image : file)!;
        const form = new FormData();
        form.set(current, f);
        form.set("context", context);
        verdict = await post(current, { method: "POST", body: form });
        label = f.name;
      } else {
        verdict = await post(current, json(current === "url" ? { url, context } : { text, context }));
        label = current === "url" ? url : text;
      }
      setResult({ verdict, fromQr: current === "qr" });
      const kind: HistoryKind = current;
      historyActions.add({ kind, label: makeLabel(kind, label), verdict });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Network error.");
    }
    setBusy(false);
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-4">
          <Tabs value={tab} onValueChange={(v) => { setTab(v as Tab); setResult(null); setError(""); setQrPayload(null); }}>
            <TabsList className="grid w-full grid-cols-5">
              {TABS.map(({ key, label, icon: Icon }) => (
                <TabsTrigger key={key} value={key}><Icon /> <span className="hidden sm:inline">{label}</span></TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="url" className="pt-4">
              <Label htmlFor="url" className="mb-2">Suspicious link</Label>
              <Input id="url" placeholder="https://..." value={url} onChange={(e) => setUrl(e.target.value)} />
              <p className="mt-2 text-xs text-muted-foreground">We analyze the address only. The link is never opened.</p>
            </TabsContent>
            <TabsContent value="text" className="pt-4">
              <Label htmlFor="text" className="mb-2">Message or email</Label>
              <Textarea id="text" rows={7} placeholder="Paste the message, including the sender's address or phone number" value={text} onChange={(e) => setText(e.target.value)} />
            </TabsContent>
            <TabsContent value="qr" className="space-y-3 pt-4">
              <FilePicker file={qr} onPick={(f) => { setQr(f); setQrPayload(null); setResult(null); setError(""); }} accept="image/png,image/jpeg,image/webp,image/gif" hint="Choose a picture of a QR code (PNG, JPEG, WebP or GIF, up to 5 MB)" />
              <p className="text-xs text-muted-foreground">The code is read on your device and the picture is never uploaded. We show you where it leads and check that address. We never open it.</p>
              {qrPayload && <QrDestination payload={qrPayload} />}
            </TabsContent>
            <TabsContent value="image" className="pt-4">
              <FilePicker file={image} onPick={setImage} accept="image/png,image/jpeg,image/webp,image/gif" hint="Choose a screenshot or photo (PNG, JPEG, WebP or GIF, up to 5 MB)" />
            </TabsContent>
            <TabsContent value="file" className="pt-4">
              <FilePicker file={file} onPick={setFile} hint="Choose a file to check. It is never opened or saved." />
            </TabsContent>
          </Tabs>
          <div>
            <Label htmlFor="context" className="mb-2">How did you get it? <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Textarea id="context" rows={2} placeholder="e.g. a text message from an unknown number" value={context} onChange={(e) => setContext(e.target.value)} />
          </div>
          <Button size="lg" className="w-full" disabled={busy || empty} onClick={check}>
            {busy && <Loader2 className="animate-spin" />} {busy ? "Checking…" : "Check it"}
          </Button>
        </CardContent>
      </Card>

      {error && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Couldn&apos;t check that</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {busy && (
        <Card><CardContent className="space-y-3"><Skeleton className="h-6 w-1/3" /><Skeleton className="h-2 w-full" /><Skeleton className="h-16 w-full" /></CardContent></Card>
      )}
      {result && <VerdictCard verdict={result.verdict} qr={result.fromQr} />}
    </div>
  );
}
