import type { Metadata } from "next";
import { HistoryList } from "@/components/history-list";
import { SiteNav } from "@/components/site-nav";

export const metadata: Metadata = { title: "History · PreClick" };

export default function HistoryPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 space-y-6 px-4 py-10 sm:py-16">
      <SiteNav current="history" />
      <header className="space-y-2 text-center">
        <h1 className="text-3xl font-bold tracking-tight">Your history</h1>
        <p className="text-sm text-muted-foreground">
          Saved only in this browser. Nothing is uploaded, and pasted messages are kept as a short preview, never in full. Images and files are never saved.
        </p>
      </header>
      <HistoryList />
    </main>
  );
}
