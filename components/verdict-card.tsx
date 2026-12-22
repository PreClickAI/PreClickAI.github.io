import { GraduationCap, ShieldAlert, ShieldCheck, ShieldX } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LESSONS, lessonFor, type Lesson } from "@/lib/lessons";
import type { Level, VerdictResult } from "@/lib/verdict";

const STYLE: Record<Level, { label: string; icon: typeof ShieldCheck; text: string; bar: string; ring: string }> = {
  safe: { label: "No flags found", icon: ShieldCheck, text: "text-emerald-700 dark:text-emerald-400", bar: "bg-emerald-500", ring: "ring-emerald-500/30" },
  suspicious: { label: "Suspicious", icon: ShieldAlert, text: "text-amber-600 dark:text-amber-400", bar: "bg-amber-500", ring: "ring-amber-500/30" },
  dangerous: { label: "Dangerous", icon: ShieldX, text: "text-red-600 dark:text-red-400", bar: "bg-red-500", ring: "ring-red-500/30" },
};

const SOURCE_NAMES: Record<string, string> = {
  device: "On this device",
  heuristics: "Built-in checks",
  phishunt: "Phishunt · recent reports",
  virustotal: "VirusTotal",
  safebrowsing: "Google Safe Browsing",
  ai: "AI analysis",
  claude: "AI analysis",
};

function LessonBox({ lesson, label = "Why is this a warning sign?" }: { lesson: Lesson; label?: string }) {
  return (
    <details className="mt-1 rounded-md bg-muted/50 px-3 py-2 text-xs">
      <summary className="flex cursor-pointer items-center gap-1.5 font-medium text-foreground">
        <GraduationCap className="size-3.5" /> {label}
      </summary>
      <div className="mt-2 space-y-1.5 text-muted-foreground">
        <p className="font-semibold text-foreground">{lesson.title}</p>
        <p>{lesson.why}</p>
        <p><span className="font-medium text-foreground">How to spot it: </span>{lesson.spot}</p>
      </div>
    </details>
  );
}

export function VerdictCard({ verdict, qr = false }: { verdict: VerdictResult; qr?: boolean }) {
  const s = STYLE[verdict.level];
  const Icon = s.icon;

  // One entry per distinct warning; show each lesson once even if several signals map to it.
  const seen = new Set<string>();
  const warnings = verdict.signals
    .filter((sig) => sig.level !== "safe" && !seen.has(sig.message) && seen.add(sig.message))
    .map((sig) => ({ message: sig.message, lesson: lessonFor(sig) }));
  const shownLessons = new Set<Lesson>();
  for (const w of warnings) {
    if (w.lesson && shownLessons.has(w.lesson)) w.lesson = null;
    else if (w.lesson) shownLessons.add(w.lesson);
  }

  const bySource = new Map<string, string[]>();
  for (const sig of verdict.signals) {
    const name = SOURCE_NAMES[sig.source] ?? sig.source;
    bySource.set(name, [...(bySource.get(name) ?? []), sig.message]);
  }

  return (
    <Card className={`ring-2 ${s.ring}`}>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <CardTitle className={`flex items-center gap-2 text-xl ${s.text}`}>
            <Icon className="size-6" /> {s.label}
          </CardTitle>
          <Badge variant="secondary">{verdict.level === "safe" ? "Limited check" : `Risk ${verdict.score}/100`}</Badge>
        </div>
        {verdict.level !== "safe" && <div className="h-2 w-full overflow-hidden rounded-full bg-muted" role="img" aria-label={`Risk score ${verdict.score} out of 100`}>
          <div className={`h-full rounded-full ${s.bar}`} style={{ width: `${Math.max(verdict.score, 3)}%` }} />
        </div>}
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert>
          <AlertTitle>What to do</AlertTitle>
          <AlertDescription>{verdict.advice}</AlertDescription>
        </Alert>
        <div>
          <h3 className="mb-2 text-sm font-medium">Why</h3>
          {warnings.length ? (
            <ul className="list-disc space-y-2 pl-5 text-sm">
              {warnings.map((w, i) => (
                <li key={i}>
                  {w.message}
                  {w.lesson && <LessonBox lesson={w.lesson} />}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm">{verdict.reasons[0]}</p>
          )}
        </div>
        {verdict.signals.filter(signal=>signal.source==="phishunt" && signal.level==="safe").map(signal=>
          <p key={signal.source} className="text-xs leading-relaxed text-muted-foreground">{signal.message}</p>)}
        {qr && <LessonBox lesson={LESSONS["qr.hidden-destination"]} label="Why are QR codes risky?" />}
        <details className="group rounded-lg border p-3 text-sm">
          <summary className="cursor-pointer font-medium">Details by source</summary>
          <div className="mt-3 space-y-3">
            {[...bySource].map(([name, messages]) => (
              <div key={name}>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{name}</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5">
                  {messages.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            ))}
            {verdict.sha256 && (
              <p className="break-all font-mono text-xs text-muted-foreground">SHA-256: {verdict.sha256}</p>
            )}
          </div>
        </details>
      </CardContent>
    </Card>
  );
}
