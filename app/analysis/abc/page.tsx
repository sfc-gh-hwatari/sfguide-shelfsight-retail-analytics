"use client";

import { Download, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Bar, CartesianGrid, Cell, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Page } from "@/components/page";
import { ConditionBar } from "@/components/condition-bar";
import { Card, CardHead, ChartTooltip, Empty, Kpi, PageHeader, Segmented, Skeleton, downloadCsv } from "@/components/ui";
import { useApp } from "@/components/app-context";
import { useQuery } from "@/lib/source";
import type { AbcTab, AbcUnit, Metric } from "@/lib/types";
import { ABC_COLORS } from "@/lib/palette";
import { axisShort, jp, num, pct, yen, yenJp } from "@/lib/format";
import { cn } from "@/lib/utils";

const ITEM_UNITS: { value: AbcUnit; label: string }[] = [
  { value: "item", label: "商品" }, { value: "minor", label: "小分類" }, { value: "middle", label: "中分類" }, { value: "major", label: "大分類" }, { value: "dept", label: "部門" },
];
const STORE_UNITS: { value: AbcUnit; label: string }[] = [
  { value: "store", label: "店舗" }, { value: "area", label: "エリア" }, { value: "format", label: "業態" }, { value: "pref", label: "都道府県" },
];
const METRICS: { value: Metric; label: string }[] = [{ value: "sales", label: "売上金額" }, { value: "qty", label: "販売数量" }, { value: "receipts", label: "レシート数" }];

export default function AbcPage() {
  const { engine, conditions } = useApp();
  const [tab, setTab] = useState<AbcTab>("item");
  const [unit, setUnit] = useState<AbcUnit>("item");
  const [metric, setMetric] = useState<Metric>("sales");
  const [cls, setCls] = useState<"all" | "A" | "B" | "C">("all");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(60);
  const { data, loading } = useQuery(engine, (e) => e.abc(conditions, tab, unit, metric), [conditions, tab, unit, metric]);
  const rows = useMemo(() => (data?.rows ?? []).filter((r) => (cls === "all" || r.cls === cls) && (!q || r.name.includes(q) || (r.sub ?? "").includes(q))), [data, cls, q]);
  const unitLabel = [...ITEM_UNITS, ...STORE_UNITS].find((u) => u.value === unit)?.label ?? "";
  const metricLabel = METRICS.find((x) => x.value === metric)!.label;
  const fmtValue = (v: number) => (metric === "sales" ? yenJp(v) : jp(v));
  const s = data?.summary; const c = data?.compare;
  return (
    <Page title="ABC分析" subtitle="売上の集中度と、伸ばす・守る・見直すの優先順位">
      <PageHeader eyebrow="ABC ANALYSIS" title="ABC分析" desc="累積構成比 70% までを A、90% までを B、それ以降を C に分類します。商品と店舗のどちらの切り口でも見られます。"
        right={<button className="btn btn-ghost" disabled={!data} onClick={() => data && downloadCsv(`abc_${unit}_${metric}.csv`, ["順位", "名称", "区分", "カテゴリ", "売上金額", "販売数量", "レシート数", "構成比", "累積構成比", "ランク"], data.rows.map((r) => [r.rank, r.name, r.sub ?? "", r.code, Math.round(r.sales), Math.round(r.qty), Math.round(r.receipts), (r.share * 100).toFixed(2), (r.cum * 100).toFixed(2), r.cls]))}><Download size={15} />CSV 出力</button>} />
      <ConditionBar />
      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {s ? <>
          <Kpi label={`対象${unitLabel}数`} value={num(s.units)} unit={unit === "item" ? "SKU" : ""} hint={`A ${s.a} · B ${s.b} · C ${s.c}`} />
          <Kpi label="売上金額" value={yenJp(s.sales)} cur={s.sales} prev={c?.sales} />
          <Kpi label="販売数量" value={jp(s.qty)} unit="点" cur={s.qty} prev={c?.qty} />
          <Kpi label="レシート数" value={jp(s.receipts)} unit="件" cur={s.receipts} prev={c?.receipts} />
        </> : Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[118px]" />)}
      </div>
      <Card className="card-pad mb-5" id="abc-pareto">
        <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Segmented label="集計単位" value={tab} onChange={(v) => { setTab(v); setUnit(v === "item" ? "item" : "store"); setLimit(60); }} options={[{ value: "item", label: "商品別" }, { value: "store", label: "店舗別" }]} />
          <Segmented label="集計軸" value={unit} onChange={(v) => { setUnit(v); setLimit(60); }} options={tab === "item" ? ITEM_UNITS : STORE_UNITS} />
          <Segmented label="指標" value={metric} onChange={setMetric} options={METRICS} />
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div><div className="card-title">パレート図（上位50）</div><div className="card-sub">{unitLabel}別 · {metricLabel} · 線は累積構成比</div></div>
          {s && <div className="flex gap-2">{(["A", "B", "C"] as const).map((k) => <span key={k} className={cn("pill", `pill-${k.toLowerCase()}`)}>{k}ランク {s[k.toLowerCase() as "a" | "b" | "c"]}件 · {pct(rows.length ? (data!.rows.filter((r) => r.cls === k).reduce((x, r) => x + r.share, 0)) : 0)}</span>)}</div>}
        </div>
        <div className={cn("mt-3 h-[340px] transition-opacity", loading && "opacity-50")}>
          {data && data.rows.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data.rows.slice(0, 50).map((r) => ({ ...r, cumPct: r.cum * 100 }))} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="rank" tickLine={false} axisLine={false} interval={4} />
                <YAxis yAxisId="v" tickFormatter={axisShort} tickLine={false} axisLine={false} width={52} />
                <YAxis yAxisId="c" orientation="right" domain={[0, 100]} tickFormatter={(v) => `${v}%`} tickLine={false} axisLine={false} width={40} />
                <Tooltip content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const r = payload[0].payload as typeof data.rows[number];
                  return (
                    <div className="max-w-[280px] rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-[12px] shadow-xl">
                      <div className="font-semibold">{r.rank}. {r.name}</div>
                      {r.sub && <div className="text-[11px] text-[var(--muted)]">{r.sub}</div>}
                      <div className="mt-1 flex justify-between gap-4"><span className="text-[var(--ink-2)]">{metricLabel}</span><b className="num">{fmtValue(r.value)}</b></div>
                      <div className="flex justify-between gap-4"><span className="text-[var(--ink-2)]">累積構成比</span><b className="num">{pct(r.cum)}</b></div>
                      <div className="mt-1"><span className={cn("pill", `pill-${r.cls.toLowerCase()}`)}>{r.cls}ランク</span></div>
                    </div>
                  );
                }} />
                <Bar yAxisId="v" dataKey="value" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                  {data.rows.slice(0, 50).map((r, i) => <Cell key={i} fill={ABC_COLORS[r.cls]} />)}
                </Bar>
                <Line yAxisId="c" type="monotone" dataKey="cumPct" stroke="#11567f" strokeWidth={2.2} dot={false} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          ) : data ? <Empty title="該当データがありません" desc="条件を変更してください。" /> : <Skeleton className="h-full" />}
        </div>
      </Card>
      <Card className="card-pad" id="abc-detail-table">
        <CardHead title={`明細（${num(rows.length)}件）`} sub="名称・カテゴリで検索できます" right={
          <div className="flex flex-wrap items-center gap-2">
            <div className="seg">{(["all", "A", "B", "C"] as const).map((k) => <button key={k} aria-pressed={cls === k} onClick={() => setCls(k)}>{k === "all" ? "すべて" : `${k}ランク`}</button>)}</div>
            <div className="relative"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" /><input className="input h-9 w-56 pl-8" placeholder="検索" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          </div>} />
        <div className="tbl-wrap max-h-[560px]">
          <table className="tbl">
            <thead><tr><th>順位</th><th className="l">名称</th><th className="l">ランク</th><th>売上金額</th><th>販売数量</th><th>レシート数</th><th>平均単価</th><th>構成比</th><th>累積構成比</th></tr></thead>
            <tbody>
              {rows.slice(0, limit).map((r) => (
                <tr key={r.code}>
                  <td className="text-[var(--muted)]">{r.rank}</td>
                  <td className="l max-w-[340px]"><div className="truncate font-semibold">{r.name}</div>{r.sub && <div className="truncate text-[11px] text-[var(--muted)]">{r.sub}</div>}</td>
                  <td className="l"><span className={cn("pill", `pill-${r.cls.toLowerCase()}`)}>{r.cls}</span></td>
                  <td>{yen(r.sales)}</td><td>{num(r.qty)}</td><td>{num(r.receipts)}</td><td>{yen(r.qty ? r.sales / r.qty : 0)}</td>
                  <td>{pct(r.share, 2)}</td>
                  <td><div className="flex items-center justify-end gap-2"><span className="relative h-1.5 w-16 overflow-hidden rounded-full bg-[var(--line)]"><span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${r.cum * 100}%`, background: ABC_COLORS[r.cls] }} /></span>{pct(r.cum)}</div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length > limit && <div className="mt-3 text-center"><button className="btn btn-sm btn-ghost" onClick={() => setLimit((l) => l + 120)}>さらに表示（残り {num(rows.length - limit)} 件）</button></div>}
      </Card>
    </Page>
  );
}
