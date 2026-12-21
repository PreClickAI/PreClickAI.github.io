import type { Metadata } from "next";
import { HistoryList } from "@/components/history-list";
import { SiteNav } from "@/components/site-nav";

export const metadata: Metadata = { title: "History · PreClick AI" };

export default function HistoryPage() {
  return (
    <>
      <SiteNav current="history" />
      <main className="history-page">
        <header className="intro">
          <h1>Check <span>history</span></h1>
          <p>Your last 50 checks, saved in this browser.</p>
        </header>
        <HistoryList />
      </main>
    </>
  );
}
