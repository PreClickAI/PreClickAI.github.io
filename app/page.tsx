import Image from "next/image";
import { CheckForm } from "@/components/check-form";
import { SiteNav } from "@/components/site-nav";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 space-y-8 px-4 py-10 sm:py-16">
      <SiteNav current="check" />
      <header className="space-y-3 text-center">
        <Image src="/logo.png" alt="PreClick AI logo" width={740} height={590} priority className="mx-auto h-auto w-56 rounded-3xl shadow-lg sm:w-64" />
        <h1 className="sr-only">PreClick AI</h1>
        <p className="text-muted-foreground">Not sure about a link, message, screenshot or file? Check it before you click.</p>
      </header>
      <CheckForm />
      <footer className="space-y-1 text-center text-xs text-muted-foreground">
        <p>Links are analyzed as text and never opened. Files and images are held in memory only; just a file&apos;s SHA-256 fingerprint is sent to VirusTotal.</p>
        <p>Results are likelihoods, not guarantees.</p>
      </footer>
    </main>
  );
}
