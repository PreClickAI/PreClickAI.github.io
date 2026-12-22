import type { Metadata, Viewport } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import "./preclick.css";
import "./hub.css";
import "./home.css";

export const metadata: Metadata = {
  title: "PreClick AI | Check before you click",
  description: "Spot warning signs in links, messages, QR codes, screenshots and files.",
  applicationName: "PreClick AI",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "PreClick AI" },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f5ff" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0e21" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
