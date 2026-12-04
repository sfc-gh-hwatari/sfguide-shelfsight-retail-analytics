"use client";

import Link from "next/link";
import { Moon, Sparkles, Sun } from "lucide-react";
import { useEffect, useState } from "react";

export function TopBar({ title, subtitle }: { title?: string; subtitle?: string }) {
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(document.documentElement.classList.contains("dark")); }, []);
  const toggle = () => {
    const next = !dark; setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem("shelfsight-theme", next ? "dark" : "light"); } catch { /* ignore */ }
  };
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[color-mix(in_srgb,var(--bg)_82%,transparent)] backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-3 px-4 pl-16 lg:px-8">
        <div className="min-w-0 flex-1">
          {title && <div className="truncate text-[13px] font-semibold text-[var(--ink)]">{title}</div>}
          {subtitle && <div className="truncate text-[11.5px] text-[var(--muted)]">{subtitle}</div>}
        </div>
        <span className="hidden items-center gap-1.5 rounded-full border border-amber-300/60 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 sm:inline-flex dark:border-amber-300/30 dark:bg-amber-400/10 dark:text-amber-300">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />Sample · 合成データ
        </span>
        <Link href="/ask" className="btn btn-sm btn-ghost hidden sm:inline-flex"><Sparkles size={14} className="text-[var(--brand)]" />Ask ShelfSight</Link>
        <button onClick={toggle} className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--line-2)] bg-[var(--surface)] text-[var(--ink-2)] hover:bg-[var(--surface-2)]" aria-label="テーマを切り替え">
          {dark ? <Sun size={15} /> : <Moon size={15} />}
        </button>
      </div>
    </header>
  );
}
