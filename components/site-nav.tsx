"use client";
import Link from "next/link";
import { History, ShieldCheck } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { useHistory } from "@/lib/use-history";

export function SiteNav({ current }: { current: "check" | "history" }) {
  const count = useHistory().length;
  const link = (active: boolean) => buttonVariants({ variant: active ? "secondary" : "ghost", size: "sm" });
  return (
    <nav className="flex justify-center gap-1" aria-label="Main">
      <Link href="/" className={link(current === "check")} aria-current={current === "check" ? "page" : undefined}>
        <ShieldCheck /> Check
      </Link>
      <Link href="/history" className={link(current === "history")} aria-current={current === "history" ? "page" : undefined}>
        <History /> History{count > 0 && <span className="ml-0.5 rounded-full bg-muted px-1.5 text-xs">{count}</span>}
      </Link>
    </nav>
  );
}
