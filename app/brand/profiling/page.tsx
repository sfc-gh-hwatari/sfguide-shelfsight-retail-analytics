"use client";

import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Page } from "@/components/page";
import { ConditionBar } from "@/components/condition-bar";
import { Card, CardHead, ChartTooltip, Kpi, PageHeader, Skeleton } from "@/components/ui";
import { useApp } from "@/components/app-context";
import { useQuery } from "@/lib/source";
import type { ProfileSlice } from "@/lib/types";
import { GENDER_COLORS } from "@/lib/palette";
import { jp, pct, yen, yenJp } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function ProfilingPage() {
  const { engine, conditions } = useApp();
  const minors = useMemo(() => (engine ? engine.m.minors.map((m, i) => ({ ...m, i, brands: engine.brandsOf(i) })).filter((m) => m.brands.length >= 2) : []), [engine]);
  const [minor, setMinor] = useState<number | null>(null);
  const [brand, setBrand] = useState<string | null>(null);
  const minorIdx = minor ?? minors.find((m) => m.name === "プレーンヨーグルト")?.i ?? minors[0]?.i ?? 0;
  const brands = useMemo(() => engine?.brandsOf(minorIdx) ?? [], [engine, minorIdx]);
  useEffect(() => { if (brand && !brands.includes(brand)) setBrand(null); }, [brands, brand]);
  const brandName = brand ?? (brands.includes("はれのひセレクト") ? "はれのひセレクト" : brands[0]);
  const { data, loading } = useQuery(engine, (e) => e.profile(conditions, minorIdx, brandName ?? ""), [conditions, minorIdx, brandName]);
  return (
    <Page title="ブランド プロファイリング" subtitle="そのブランドを買っているのはどんな人か（カテゴリ購入者との比較）">
      <PageHeader eyebrow="BRAND PROFILING" title="ブランド プロファイリング" desc="カテゴリの購入者全体を 100 としたとき、そのブランドの購入者にどの層が多いかを指数で示します。120 以上なら「その層に強い」、80 以下なら「弱い」が目安です。" />
      <ConditionBar />
      <Card className="card-pad mb-5" id="profiling-picker">
        <div className="grid gap-4 md:grid-cols-[260px_1fr]">
          <label className="block">
            <span className="mb-1.5 block text-[12px] font-bold text-[var(--muted)]">カテゴリ（小分類）</span>
            <select className="input" value={minorIdx} onChange={(e) => { setMinor(Number(e.target.value)); setBrand(null); }}>
              {minors.map((m) => <option key={m.code} value={m.i}>{engine?.m.middles[m.middle].name} / {m.name}</option>)}
            </select>
          </label>
          <div>
            <span className="mb-1.5 block text-[12px] font-bold text-[var(--muted)]">ブランド（カテゴリ内の金額シェア）</span>
            <div className="flex flex-wrap gap-2">
              {(data?.brands ?? brands.map((b) => ({ name: b, share: 0, pb: b === "はれのひセレクト" }))).map((b) => (
                <button key={b.name} onClick={() => setBrand(b.name)} className={cn("chip h-9 px-3.5", brandName === b.name && "chip-on")}>
                  {b.name}{b.pb && <span className="rounded bg-[var(--brand)]/15 px-1 text-[10px] font-bold text-[var(--brand-ink)]">PB</span>}
                  {b.share > 0 && <span className="num text-[11px] text-[var(--muted)]">{pct(b.share)}</span>}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>
      {!data ? <Skeleton className="h-[480px]" /> : (
        <div className={cn("space-y-5 transition-opacity", loading && "opacity-50")}>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
            <Kpi label="購入者数" value={jp(data.kpis.buyers)} unit="人" hint={`カテゴリ購入者 ${jp(data.kpis.categoryBuyers)}人`} />
            <Kpi label="浸透率" value={pct(data.kpis.penetration)} hint="カテゴリ購入者に占める割合" color="#14b8a6" />
            <Kpi label="売上金額" value={yenJp(data.kpis.sales)} hint={`カテゴリ内シェア ${pct(data.brands.find((b) => b.name === data.brand)?.share ?? 0)}`} />
            <Kpi label="1人あたり購入額" value={yen(data.kpis.avgSpend)} hint="期間内" color="#f5a524" />
            <Kpi label="平均購入日数" value={`${data.kpis.freq.toFixed(1)}日`} hint="期間内" color="#8b5cf6" />
            <Kpi label="リピート率" value={pct(data.kpis.repeatRate)} hint="2日以上購入" color="#f07167" />
          </div>
          <div className="grid gap-5 xl:grid-cols-2">
            <IndexCard title="性別" slices={data.gender} />
            <IndexCard title="年代" slices={data.age} />
            <IndexCard title="会員ランク" slices={data.rank} />
            <IndexCard title="居住エリア（よく使う店舗）" slices={data.area} />
          </div>
          <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
            <Card className="card-pad" id="profiling-pyramid">
              <CardHead title={`${data.brand} 購入者の男女×年代`} sub="構成比（左: 男性 / 右: 女性）と年代の指数" />
              <div className="space-y-1.5">
                {data.ageGender.map((r) => {
                  const max = Math.max(...data.ageGender.flatMap((x) => [x.male, x.female]), 0.01);
                  return (
                    <div key={r.age} className="grid grid-cols-[1fr_64px_1fr_56px] items-center gap-2 text-[12px]">
                      <div className="flex justify-end"><div className="flex h-6 items-center justify-end rounded-l-md pr-1.5 text-[10.5px] font-semibold text-white" style={{ width: `${(r.male / max) * 100}%`, minWidth: r.male ? 28 : 0, background: GENDER_COLORS.男性 }}>{r.male ? pct(r.male, 0) : ""}</div></div>
                      <div className="text-center font-semibold text-[var(--ink-2)]">{r.age}</div>
                      <div><div className="flex h-6 items-center rounded-r-md pl-1.5 text-[10.5px] font-semibold text-[#04263b]" style={{ width: `${(r.female / max) * 100}%`, minWidth: r.female ? 28 : 0, background: GENDER_COLORS.女性 }}>{r.female ? pct(r.female, 0) : ""}</div></div>
                      <IndexBadge v={r.index} />
                    </div>
                  );
                })}
              </div>
            </Card>
            <Card className="card-pad" id="profiling-brand-share">
              <CardHead title={`${data.category} のブランド構成`} sub="金額シェアと購入者数" />
              <ul className="space-y-3">
                {data.brands.map((b) => (
                  <li key={b.name}>
                    <div className="mb-1 flex items-center justify-between text-[12.5px]"><span className={cn("font-semibold", b.name === data.brand && "text-[var(--navy)] dark:text-[var(--brand-ink)]")}>{b.name}{b.pb && <span className="ml-1.5 rounded bg-[var(--brand)]/15 px-1 text-[10px] font-bold text-[var(--brand-ink)]">PB</span>}</span><span className="num text-[var(--muted)]">{jp(b.buyers)}人 · <b className="text-[var(--ink)]">{pct(b.share)}</b></span></div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-[var(--surface-2)]"><div className="h-full rounded-full" style={{ width: `${b.share * 100}%`, background: b.name === data.brand ? "linear-gradient(90deg,#29b5e8,#11567f)" : "#cbd5e1" }} /></div>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      )}
    </Page>
  );
}

function IndexBadge({ v }: { v: number }) {
  const cls = v >= 120 ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300" : v <= 80 ? "bg-rose-500/15 text-rose-600 dark:text-rose-300" : "bg-[var(--surface-2)] text-[var(--ink-2)]";
  return <span className={cn("num rounded-md px-1.5 py-0.5 text-center text-[11px] font-bold", cls)}>{v ? Math.round(v) : "—"}</span>;
}

function IndexCard({ title, slices }: { title: string; slices: ProfileSlice[] }) {
  const data = slices.map((s) => ({ ...s, idx: Math.round(s.index) }));
  return (
    <Card className="card-pad">
      <CardHead title={title} sub="棒: 指数（カテゴリ購入者 = 100） · 表: 構成比" />
      <div className="grid gap-4 md:grid-cols-[1.2fr_1fr]">
        <div className="h-[200px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 4, bottom: 0 }}>
              <CartesianGrid horizontal={false} strokeDasharray="3 3" />
              <XAxis type="number" domain={[0, (max: number) => Math.max(160, Math.ceil(max / 20) * 20)]} tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey="key" tickLine={false} axisLine={false} width={64} />
              <ReferenceLine x={100} stroke="#11567f" strokeDasharray="4 3" />
              <Tooltip content={<ChartTooltip format={(v) => `${v}`} />} cursor={{ fill: "color-mix(in srgb, var(--brand) 8%, transparent)" }} />
              <Bar dataKey="idx" name="指数" radius={[0, 5, 5, 0]} barSize={16}>{data.map((d) => <Cell key={d.key} fill={d.idx >= 120 ? "#14b8a6" : d.idx <= 80 ? "#f07167" : "#29b5e8"} />)}</Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <table className="tbl self-start">
          <thead><tr><th className="l">区分</th><th>ブランド</th><th>カテゴリ</th><th>指数</th></tr></thead>
          <tbody>{data.map((d) => <tr key={d.key}><td className="l font-semibold">{d.key}</td><td>{pct(d.brand)}</td><td className="text-[var(--muted)]">{pct(d.category)}</td><td><IndexBadge v={d.index} /></td></tr>)}</tbody>
        </table>
      </div>
    </Card>
  );
}
