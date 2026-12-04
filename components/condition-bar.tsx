"use client";

import Link from "next/link";
import { CalendarRange, Package, SlidersHorizontal, Store, UserRound } from "lucide-react";
import type { Engine } from "@/lib/sample-engine";
import type { Conditions } from "@/lib/types";
import { useApp } from "./app-context";

export function describe(c: Conditions, e?: Engine) {
  const period = `${c.baseStart.replaceAll("-", "/")} 〜 ${c.baseEnd.replaceAll("-", "/")}`;
  const compare = c.compareEnabled ? `${c.compareStart.replaceAll("-", "/")} 〜 ${c.compareEnd.replaceAll("-", "/")}` : null;
  const storeParts = [...c.areas, ...c.formats];
  let store = storeParts.length ? storeParts.join("・") : "全店舗";
  if (c.stores.length) {
    const names = e ? c.stores.map((code) => e.m.stores.find((s) => s.code === code)?.name.replace("はれのひマート ", "") ?? code) : c.stores;
    store = names.length <= 2 ? names.join("・") : `${names.length}店舗`;
  }
  const catNames = (codes: string[], list: { code: string; name: string }[]) => codes.map((cd) => list.find((x) => x.code === cd)?.name ?? cd);
  let product = "全商品";
  if (e) {
    const parts = [
      ...catNames(c.minors, e.m.minors), ...(!c.minors.length ? catNames(c.middles, e.m.middles) : []),
      ...(!c.minors.length && !c.middles.length ? catNames(c.majors, e.m.majors) : []),
      ...(!c.minors.length && !c.middles.length && !c.majors.length ? catNames(c.depts, e.m.depts) : []),
    ];
    if (parts.length) product = parts.length <= 3 ? parts.join("・") : `${parts.slice(0, 2).join("・")} ほか${parts.length - 2}`;
  }
  const member = c.member.enabled ? [...c.member.genders, ...c.member.ages, ...c.member.ranks].join("・") || "会員のみ" : "全顧客";
  return { period, compare, store, product, member };
}

export function ConditionBar() {
  const { conditions, engine } = useApp();
  const d = describe(conditions, engine);
  const Item = ({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) => (
    <div className="flex min-w-0 items-center gap-2 rounded-xl bg-[var(--surface-2)] px-3 py-1.5">
      <span className="text-[var(--brand-ink)]">{icon}</span>
      <span className="text-[11px] font-semibold text-[var(--muted)]">{label}</span>
      <span className="truncate text-[12.5px] font-semibold text-[var(--ink)]">{value}</span>
    </div>
  );
  return (
    <div className="card rise mb-5 flex flex-wrap items-center gap-2 p-2.5">
      <Item icon={<CalendarRange size={14} />} label="期間" value={d.period + (d.compare ? `（比較 ${d.compare}）` : "")} />
      <Item icon={<Store size={14} />} label="店舗" value={d.store} />
      <Item icon={<Package size={14} />} label="商品" value={d.product} />
      <Item icon={<UserRound size={14} />} label="顧客" value={d.member} />
      <Link href="/analysis/conditions" className="btn btn-sm btn-ghost ml-auto"><SlidersHorizontal size={14} />条件を変更</Link>
    </div>
  );
}
