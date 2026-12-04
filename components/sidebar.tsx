"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight, BarChart3, LayoutDashboard, Menu, MessageSquareText, ShoppingBasket, SlidersHorizontal, Target, TrendingUp, Users, X,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { REPO } from "@/lib/hosted";
import { Logo } from "./logo";

const NAV = [
  { group: "分析", items: [
    { href: "/", label: "概況", icon: LayoutDashboard, desc: "今月のKPIと注目ポイント" },
    { href: "/analysis/conditions", label: "分析条件", icon: SlidersHorizontal, desc: "期間・店舗・商品・会員" },
    { href: "/analysis/abc", label: "ABC分析", icon: BarChart3, desc: "売上構成とランク" },
    { href: "/analysis/attributes", label: "顧客属性", icon: Users, desc: "性年代・エリア・頻度" },
    { href: "/analysis/trend", label: "トレンド", icon: TrendingUp, desc: "推移と期間比較" },
    { href: "/analysis/basket", label: "バスケット", icon: ShoppingBasket, desc: "併売とリフト" },
  ] },
  { group: "ブランド", items: [
    { href: "/brand/profiling", label: "プロファイリング", icon: Target, desc: "購買者像" },
    { href: "/brand/switching", label: "スイッチング", icon: ArrowLeftRight, desc: "ブランド間の移動" },
  ] },
  { group: "AI", items: [
    { href: "/ask", label: "Ask ShelfSight", icon: MessageSquareText, desc: "自然言語で質問", badge: "AI" },
  ] },
];

export function Sidebar() {
  const path = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <>
      <button className="fixed left-3 top-3 z-40 grid h-10 w-10 place-items-center rounded-xl bg-[var(--deep)] text-white lg:hidden" onClick={() => setOpen(true)} aria-label="メニューを開く">
        <Menu size={18} />
      </button>
      {open && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col text-white transition-transform lg:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full",
      )} style={{ background: "linear-gradient(180deg, #082338 0%, #0a2a42 55%, #0b3350 100%)" }}>
        <div className="flex items-center justify-between px-5 pb-4 pt-5">
          <Link href="/" className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
            <Logo />
            <div className="leading-tight">
              <div className="text-[15px] font-bold tracking-tight">ShelfSight</div>
              <div className="text-[10.5px] text-sky-100/60">ID-POS 分析 · はれのひマート</div>
            </div>
          </Link>
          <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="閉じる"><X size={18} /></button>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-4">
          {NAV.map((g) => (
            <div key={g.group} className="mt-3">
              <div className="px-3 pb-1.5 text-[10.5px] font-bold tracking-[.16em] text-sky-100/45">{g.group}</div>
              {g.items.map((it) => {
                const Icon = it.icon; const on = active(it.href);
                return (
                  <Link key={it.href} href={it.href} onClick={() => setOpen(false)}
                    className={cn("group relative mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2 transition",
                      on ? "bg-white/[.10] text-white" : "text-sky-50/75 hover:bg-white/[.06] hover:text-white")}>
                    {on && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-[var(--brand)]" />}
                    <Icon size={17} className={on ? "text-[var(--brand)]" : "text-sky-100/60 group-hover:text-sky-100"} />
                    <span className="flex-1">
                      <span className="block text-[13.5px] font-semibold">{it.label}</span>
                      <span className="block text-[10.5px] text-sky-100/45">{it.desc}</span>
                    </span>
                    {"badge" in it && it.badge && <span className="rounded-md bg-[var(--brand)]/20 px-1.5 py-0.5 text-[10px] font-bold text-[var(--brand)]">{it.badge}</span>}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="m-3 rounded-2xl border border-white/10 bg-white/[.04] p-3.5 text-[11.5px] leading-relaxed text-sky-50/70">
          <div className="mb-1 flex items-center gap-1.5 font-bold text-white"><span className="h-1.5 w-1.5 rounded-full bg-amber-300" />サンプルモード</div>
          合成データで動く例です。実在の企業・店舗・人物とは無関係です。
          <a href={REPO} target="_blank" rel="noopener noreferrer" className="mt-1.5 block font-semibold text-[var(--brand)] hover:underline">リポジトリを見る ↗</a>
        </div>
      </aside>
    </>
  );
}

export function PageFrame({ children }: { children: ReactNode }) {
  return <div className="min-h-screen lg:pl-[248px]">{children}</div>;
}
