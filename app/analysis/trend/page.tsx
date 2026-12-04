"use client";

import { Download } from "lucide-react";
import { useMemo, useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Page } from "@/components/page";
import { ConditionBar } from "@/components/condition-bar";
import { Card, CardHead, ChartTooltip, Kpi, PageHeader, Segmented, Skeleton, downloadCsv } from "@/components/ui";
import { useApp } from "@/components/app-context";
import { useQuery } from "@/lib/source";
import type { Granularity, TrendAxis, TrendMetric } from "@/lib/types";
import { SERIES } from "@/lib/palette";
import { axisShort, jp, num, shortMonth, yen, yenJp } from "@/lib/format";
import { cn } from "@/lib/utils";

const AXES: { value: TrendAxis; label: string }[] = [
  { value: "total", label: "合計" }, { value: "dept", label: "部門" }, { value: "major", label: "大分類" }, { value: "middle", label: "中分類" }, { value: "minor", label: "小分類" }, { value: "item", label: "商品" },
];
const METRICS: { value: TrendMetric; label: string }[] = [
  { value: "sales", label: "売上金額" }, { value: "qty", label: "販売数量" }, { value: "receipts", label: "レシート数" }, { value: "price", label: "平均単価" },
];

export default function TrendPage() {
  const { engine, conditions } = useApp();
  const [view, setView] = useState<"trend" | "compare">("trend");
  const [gran, setGran] = useState<Granularity>("month");
  const [axis, setAxis] = useState<TrendAxis>("dept");
  const [metric, setMetric] = useState<TrendMetric>("sales");
  const [hidden, setHidden] = useState<string[]>([]);
  const { data, loading } = useQuery(engine, (e) => e.trend(conditions, gran, axis, metric), [conditions, gran, axis, metric]);
  const fmt = (v: number) => (metric === "sales" ? yenJp(v) : metric === "price" ? yen(v) : jp(v));
  const label = (p: string) => (gran === "month" ? shortMonth(p) : gran === "week" ? p.slice(2) : p.slice(5).replace("-", "/"));
  const chartData = useMemo(() => data?.periods.map((p, i) => Object.fromEntries([["period", p], ...data.series.map((s) => [s.name, s.values[i]])])) ?? [], [data]);
  const metricLabel = METRICS.find((m) => m.value === metric)!.label;
  return (
    <Page title="トレンド" subtitle="推移と前期比較で、季節性と伸びているカテゴリを見つける">
      <PageHeader eyebrow="TREND" title="トレンド分析" desc="月・週・日の粒度で推移を見ます。比較期間を設定すると、同じ並びで期間比較ができます。"
        right={<button className="btn btn-ghost" disabled={!data} onClick={() => data && downloadCsv(`trend_${gran}_${axis}_${metric}.csv`, ["期間", "系列", metricLabel, "店舗数", "会員購入者数"], data.table.map((r) => [r.period, r.series, Math.round(r.value), r.stores, Math.round(r.members)]))}><Download size={15} />CSV 出力</button>} />
      <ConditionBar />
      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {data ? <>
          <Kpi label={metric === "price" ? `平均単価（期間平均）` : `${metricLabel}（期間合計）`} value={fmt(data.totals.base)} cur={data.totals.base} prev={metric === "price" ? data.totals.compare : data.compare.reduce((s, c) => s + (c.compare ?? 0), 0) || null} />
          <Kpi label="期間数" value={num(data.periods.length)} unit={gran === "month" ? "か月" : gran === "week" ? "週" : "日"} hint={`${data.periods[0]} 〜 ${data.periods[data.periods.length - 1]}`} />
          <Kpi label="最大" value={fmt(data.totals.max.value)} hint={data.totals.max.period} color="#f5a524" />
          <Kpi label="最小" value={fmt(data.totals.min.value)} hint={data.totals.min.period} color="#94a3b8" />
        </> : Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[118px]" />)}
      </div>
      <Card className="card-pad mb-5" id="trend-chart">
        <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-3">
          <Segmented label="表示" value={view} onChange={setView} options={[{ value: "trend", label: "推移" }, { value: "compare", label: "期間比較" }]} />
          <Segmented label="粒度" value={gran} onChange={setGran} options={[{ value: "month", label: "月" }, { value: "week", label: "週" }, { value: "day", label: "日" }]} />
          {view === "trend" && <Segmented label="集計軸" value={axis} onChange={(v) => { setAxis(v); setHidden([]); }} options={AXES} />}
          <Segmented label="指標" value={metric} onChange={setMetric} options={METRICS} />
        </div>
        <div className={cn("h-[380px] transition-opacity", loading && "opacity-50")}>
          {!data ? <Skeleton className="h-full" /> : view === "trend" ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="period" tickFormatter={label} tickLine={false} axisLine={false} minTickGap={18} />
                <YAxis tickFormatter={axisShort} tickLine={false} axisLine={false} width={52} />
                <Tooltip content={<ChartTooltip format={fmt} />} />
                <Legend iconType="circle" onClick={(e) => { const k = String(e.dataKey); setHidden((h) => (h.includes(k) ? h.filter((x) => x !== k) : [...h, k])); }} wrapperStyle={{ cursor: "pointer", paddingTop: 8 }} />
                {data.series.map((s, i) => <Line key={s.name} type="monotone" dataKey={s.name} stroke={SERIES[i % SERIES.length]} strokeWidth={2.2} dot={gran === "month" ? { r: 2.5 } : false} hide={hidden.includes(s.name)} isAnimationActive={false} />)}
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.compare} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="index" tickFormatter={(i) => `${i}${gran === "month" ? "か月目" : gran === "week" ? "週目" : ""}`} tickLine={false} axisLine={false} minTickGap={18} />
                <YAxis tickFormatter={axisShort} tickLine={false} axisLine={false} width={52} />
                <Tooltip content={({ active, payload }) => {
                  if (!active || !payload?.length) return null; const r = payload[0].payload as typeof data.compare[number];
                  return (
                    <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-[12px] shadow-xl">
                      <div className="flex justify-between gap-6"><span className="text-[var(--ink-2)]">基準 {r.baseLabel}</span><b className="num">{fmt(r.base)}</b></div>
                      {r.compare !== null && <div className="flex justify-between gap-6"><span className="text-[var(--ink-2)]">比較 {r.compareLabel}</span><b className="num">{fmt(r.compare)}</b></div>}
                      {r.compare ? <div className={cn("mt-1 text-right font-semibold", r.base >= r.compare ? "up" : "down")}>{((r.base / r.compare - 1) * 100).toFixed(1)}%</div> : null}
                    </div>
                  );
                }} />
                <Legend iconType="circle" wrapperStyle={{ paddingTop: 8 }} />
                <Line type="monotone" dataKey="base" name="基準期間" stroke="#29b5e8" strokeWidth={2.6} dot={false} isAnimationActive={false} />
                <Line type="monotone" dataKey="compare" name="比較期間" stroke="#f5a524" strokeWidth={2.2} strokeDasharray="6 4" dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
        {view === "compare" && !conditions.compareEnabled && <p className="mt-2 text-[12px] text-[var(--muted)]">比較期間が未設定です。「分析条件」で比較期間を有効にしてください。</p>}
      </Card>
      <Card className="card-pad" id="trend-table">
        <CardHead title="期間別の明細" sub={`${AXES.find((a) => a.value === axis)?.label} × ${metricLabel}（上位15系列）`} />
        {data && (
          <div className="tbl-wrap max-h-[460px]">
            <table className="tbl">
              <thead><tr><th className="l">系列</th>{data.periods.slice(-12).map((p) => <th key={p}>{label(p)}</th>)}<th>合計 / 平均</th></tr></thead>
              <tbody>{data.series.map((s, i) => {
                const vals = s.values.slice(-12);
                const agg = metric === "price" ? vals.reduce((a, b) => a + b, 0) / (vals.length || 1) : vals.reduce((a, b) => a + b, 0);
                const max = Math.max(...vals);
                return (
                  <tr key={s.name}>
                    <td className="l font-semibold"><span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full" style={{ background: SERIES[i % SERIES.length] }} /><span className="max-w-[220px] truncate">{s.name}</span></span></td>
                    {vals.map((v, j) => <td key={j} style={{ background: `color-mix(in srgb, #29b5e8 ${max ? Math.round((v / max) * 18) : 0}%, transparent)` }}>{metric === "sales" ? jp(v) : metric === "price" ? yen(v) : jp(v)}</td>)}
                    <td className="font-semibold">{fmt(agg)}</td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        )}
        {data && data.periods.length > 12 && <p className="mt-2 text-[12px] text-[var(--muted)]">表は直近12期間を表示しています。CSV にはすべての期間が含まれます。</p>}
      </Card>
    </Page>
  );
}
