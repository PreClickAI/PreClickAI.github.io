import { SiteNav } from "@/components/site-nav";
import { DownloadWin } from "@/components/download-win";

export default function DownloadPage() {
  return (
    <>
      <SiteNav current="download" />
      <main className="home">
        <header className="intro">
          <h1>Download <span>PreClick AI.</span></h1>
          <p>Choose your platform to get started.</p>
        </header>
        <DownloadWin />
      </main>
    </>
  );
}
