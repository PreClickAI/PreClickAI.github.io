"use client";
import { useState } from "react";
import { AppLink } from "@/components/site-nav";
import { History } from "lucide-react";
import { ChevronDown, Download, FileText, Image as ImageIcon, Link2, MessageSquareText, QrCode, Trash2, type LucideIcon } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { VerdictCard } from "@/components/verdict-card";
import type { HistoryEntry, HistoryKind } from "@/lib/history";
import { exportJson, formatReport, kindLabel, reportFileName } from "@/lib/report";
import { historyActions, useHistory, useHistorySaving } from "@/lib/use-history";
import type { Level } from "@/lib/verdict";

const ICONS: Record<HistoryKind, LucideIcon> = { url: Link2, text: MessageSquareText, image: ImageIcon, file: FileText, qr: QrCode };
const LEVEL: Record<Level, { label: string; cls: string }> = {
  safe: { label: "No flags", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" },
  suspicious: { label: "Suspicious", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-400" },
  dangerous: { label: "Dangerous", cls: "bg-red-500/15 text-red-700 dark:text-red-400" },
};

function download(name: string, body: string, type: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function Row({ entry }: { entry: HistoryEntry }) {
  const [open, setOpen] = useState(false);
  const Icon = ICONS[entry.kind];
  const lv = LEVEL[entry.verdict.level];
  return (
    <Card size="sm">
      <CardContent className="space-y-3">
        <div className="flex items-start gap-3">
          <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-label={kindLabel(entry.kind)} />
          <div className="min-w-0 flex-1">
            <p className="wrap-anywhere text-sm font-medium">{entry.label || "(empty)"}</p>
            <p className="text-xs text-muted-foreground">{kindLabel(entry.kind)} · {new Date(entry.at).toLocaleString()}</p>
          </div>
          <Badge className={lv.cls}>{lv.label}</Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setOpen(!open)} aria-expanded={open}>
            <ChevronDown className={open ? "rotate-180" : ""} /> {open ? "Hide details" : "Details"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => download(reportFileName(entry), formatReport(entry), "text/plain")}>
            <Download /> Save report
          </Button>
          <Button variant="ghost" size="sm" onClick={() => historyActions.remove(entry.id)} aria-label={`Delete ${entry.label}`}>
            <Trash2 /> Delete
          </Button>
        </div>
        {open && <VerdictCard verdict={entry.verdict} qr={entry.kind === "qr"} />}
      </CardContent>
    </Card>
  );
}

export function HistorySummary() {
  const entries = useHistory();
  const save = useHistorySaving();
  const [issue,setIssue] = useState(false);
  const counts = entries.reduce((acc,x) => { acc[x.verdict.level]++;return acc; },{safe:0,suspicious:0,dangerous:0});
  return <section className="paper dashboard" aria-label="Security dashboard">
    <div className="metrics">
      <div><strong>{entries.length}</strong>Saved checks</div>
      <div><strong>{counts.suspicious}</strong>Suspicious</div>
      <div><strong>{counts.dangerous}</strong>Dangerous</div>
    </div>
    <label><input type="checkbox" checked={save} onChange={e=>setIssue(!historyActions.setSaving(e.target.checked))}/> Save new checks in this browser</label>
    <p>{issue?"Couldn’t save this preference. Check browser storage settings.":save?"Up to 50 results, including message previews.":"Saving is off. Previously saved checks stay until you delete them."}</p>
  </section>;
}

export function HistoryList() {
  const entries = useHistory();
  const [confirmClear, setConfirmClear] = useState(false);

  if (!entries.length)
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          <History className="mx-auto mb-4 size-12 rounded-2xl bg-muted p-3 text-primary" />
          <h2 className="mb-2 text-lg font-bold text-foreground">No checks yet</h2>
          <p>You can review saved results here when history is enabled.</p>
          <AppLink href="/" className="mt-5 inline-block font-bold text-primary hover:underline">Run a check →</AppLink>
        </CardContent>
      </Card>
    );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{entries.length} saved check{entries.length === 1 ? "" : "s"}</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => download("preclick-history.json", exportJson(entries), "application/json")}>
            <Download /> Export all
          </Button>
          <Button variant="destructive" size="sm" onClick={() => setConfirmClear(true)}>
            <Trash2 /> Clear all
          </Button>
        </div>
      </div>
      {entries.map((e) => <Row key={e.id} entry={e} />)}

      <AlertDialog open={confirmClear} onOpenChange={setConfirmClear}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete all history?</AlertDialogTitle>
            <AlertDialogDescription>This removes all {entries.length} saved checks from this browser. It can&apos;t be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => { historyActions.clear(); setConfirmClear(false); }}>Delete all</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
