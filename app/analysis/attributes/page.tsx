"use client";

import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Page } from "@/components/page";
import { ConditionBar } from "@/components/condition-bar";
import { Card, CardHead, ChartTooltip, PageHeader, Segmented, Skeleton } from "@/components/ui";
import { useApp } from "@/components/app-context";
import { useQuery } from "@/lib/source";
import type { AttributeResult } from "@/lib/types";
import { GENDER_COLORS, SEG_COLORS } from "@/lib/palette";
import { axisShort, jp, num, pct, yen, yenJp } from "@/lib/format";
import { cn } from "@/lib/utils";

type Tab = "demo" | "area" | "behavior" | "freq";
type DemoMetric = "share" | "buyers" | "repeatRate" | "avgSpend" | "avgFreq";
const DEMO_METRICS: { value: DemoMetric; label: string; fmt: (v: number) => string }[] = [
  { value: "share", label: "購入者構成比", fmt: (v) => pct(v) },
  { value: "buyers", label: "購入者数", fmt: (v) => jp(v, "人") },
  { value: "repeatRate", label: "リピート率", fmt: (v) => pct(v) },
  { value: "avgSpend", label: "1人あたり購入額", fmt: (v) => yen(v) },
  { value: "avgFreq", label: "平均購入日数", fmt: (v) => `${v.toFixed(1)}日` },
];

export default function AttributesPage() {
  const { engine, conditions } = useApp();
  const [tab, setTab] = useState<Tab>("demo");
  const { data, loading } = useQuery(engine, (e) => e.attributes(conditions), [conditions]);
  const s = data?.summary;
  return (
    <Page title="顧客属性" subtitle="会員 ID 付きレシートから見る、誰が・どこで・いつ・どれくらい買うか">
      <PageHeader eyebrow="CUSTOMER ATTRIBUTES" title="顧客属性分析" desc="会員のレシートだけを集計します。リピート率は期間内に2日以上購入した会員の割合です。" />
      <ConditionBar />
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {s ? [
          ["購入会員数", jp(s.activeMembers, "人"), true], ["会員売上", yenJp(s.sales), true], ["会員レシート数", jp(s.transactions, "件"), false],
          ["客単価", yen(s.avgBasket), false], ["買上点数", `${s.avgItems.toFixed(1)}点`, false], ["会員総数", jp(s.totalMembers, "人"), false],
        ].map(([k, v, hl]) => (
          <div key={String(k)} className={cn("card rise px-4 py-3.5", hl && "border-[color-mix(in_srgb,var(--brand)_45%,var(--line))]")}>
            <div className="text-[11.5px] font-semibold text-[var(--muted)]">{k}</div>
            <div className={cn("num mt-1 text-[20px] font-bold tracking-tight", hl && "text-[var(--navy)] dark:text-[var(--brand-ink)]")}>{v}</div>
          </div>
        )) : Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-[78px]" />)}
      </div>
      <div className="mb-4 flex gap-1 border-b border-[var(--line)]">
        {([["demo", "性年代"], ["area", "エリア"], ["behavior", "購買行動"], ["freq", "購入頻度・リピート"]] as const).map(([k, label], i) => (
          <button key={k} onClick={() => setTab(k)} className={cn("relative px-4 py-2.5 text-[13.5px] font-semibold transition", tab === k ? "text-[var(--navy)] dark:text-[var(--brand-ink)]" : "text-[var(--muted)] hover:text-[var(--ink)]")}>
            <span className="mr-1.5 text-[11px] opacity-60">{i + 1}</span>{label}
            {tab === k && <span className="absolute inset-x-3 -bottom-px h-[3px] rounded-t bg-[var(--brand)]" />}
          </button>
        ))}
      </div>
      <div className={cn("transition-opacity", loading && "opacity-50")}>
        {!data ? <Skeleton className="h-[420px]" /> : tab === "demo" ? <DemoTab data={data} /> : tab === "area" ? <AreaTab data={data} /> : tab === "behavior" ? <BehaviorTab data={data} /> : <FreqTab data={data} />}
      </div>
    </Page>
  );
}

type Data = AttributeResult;

function DemoTab({ data }: { data: Data }) {
  const [metric, setMetric] = useState<DemoMetric>("share");
  const [axis, setAxis] = useState<"ageGender" | "age" | "gender">("ageGender");
  const m = DEMO_METRICS.find((x) => x.value === metric)!;
  const ages = [...new Set(data.ageGender.map((r) => r.age))];
  const agg = (rows: typeof data.ageGender) => {
    const buyers = rows.reduce((s, r) => s + r.buyers, 0); const sales = rows.reduce((s, r) => s + r.sales, 0);
    const total = data.ageGender.reduce((s, r) => s + r.buyers, 0);
    return { buyers, share: total ? buyers / total : 0, avgSpend: buyers ? sales / buyers : 0, repeatRate: buyers ? rows.reduce((s, r) => s + r.repeatRate * r.buyers, 0) / buyers : 0, avgFreq: buyers ? rows.reduce((s, r) => s + r.avgFreq * r.buyers, 0) / buyers : 0 };
  };
  const chart = axis === "gender"
    ? ["男性", "女性"].map((g) => ({ label: g, value: agg(data.ageGender.filter((r) => r.gender === g))[metric] }))
    : axis === "age"
      ? ages.map((a) => ({ label: a, value: agg(data.ageGender.filter((r) => r.age === a))[metric] }))
      : ages.map((a) => ({ label: a, 男性: data.ageGender.find((r) => r.age === a && r.gender === "男性")?.[metric] ?? 0, 女性: data.ageGender.find((r) => r.age === a && r.gender === "女性")?.[metric] ?? 0 }));
  return (
    <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
      <Card className="card-pad" id="age-gender-chart">
        <div className="mb-4 flex flex-wrap gap-x-5 gap-y-3">
          <Segmented label="集計軸" value={axis} onChange={setAxis} options={[{ value: "ageGender", label: "男女×年代" }, { value: "age", label: "年代" }, { value: "gender", label: "男女" }]} />
          <Segmented label="指標" value={metric} onChange={setMetric} options={DEMO_METRICS.map(({ value, label }) => ({ value, label }))} />
        </div>
        <div className="card-title">{m.label}（{axis === "ageGender" ? "男女×年代" : axis === "age" ? "年代" : "男女"}）</div>
        <div className="mt-3 h-[330px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={3}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} />
              <YAxis tickFormatter={(v) => (metric === "share" || metric === "repeatRate" ? `${Math.round(v * 100)}%` : axisShort(v))} tickLine={false} axisLine={false} width={48} />
              <Tooltip content={<ChartTooltip format={m.fmt} />} cursor={{ fill: "color-mix(in srgb, var(--brand) 8%, transparent)" }} />
              {/* recharts only sees direct children or arrays, not fragments */}
              {axis === "ageGender" ? [
                <Legend key="legend" iconType="circle" />,
                <Bar key="m" dataKey="男性" fill={GENDER_COLORS.男性} radius={[5, 5, 0, 0]} />,
                <Bar key="f" dataKey="女性" fill={GENDER_COLORS.女性} radius={[5, 5, 0, 0]} />,
              ] : <Bar dataKey="value" name={m.label} fill="#29b5e8" radius={[5, 5, 0, 0]} />}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <Card className="card-pad" id="age-gender-table">
        <CardHead title="男女×年代 詳細" sub="会員のみ · 期間内" />
        <div className="tbl-wrap max-h-[410px]">
          <table className="tbl">
            <thead><tr><th className="l">年代</th><th className="l">性別</th><th>構成比</th><th>購入者数</th><th>リピート率</th><th>1人あたり</th><th>購入日数</th></tr></thead>
            <tbody>{data.ageGender.map((r) => (
              <tr key={r.age + r.gender}><td className="l font-semibold">{r.age}</td><td className="l"><span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ background: GENDER_COLORS[r.gender as "男性" | "女性"] }} />{r.gender}</span></td>
                <td>{pct(r.share)}</td><td>{num(r.buyers)}</td><td>{pct(r.repeatRate)}</td><td>{yen(r.avgSpend)}</td><td>{r.avgFreq.toFixed(1)}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function AreaTab({ data }: { data: Data }) {
  const [metric, setMetric] = useState<"sales" | "transactions" | "buyers" | "avgBasket">("sales");
  const fmt = (v: number) => (metric === "sales" ? yenJp(v) : metric === "avgBasket" ? yen(v) : jp(v));
  const rows = [...data.area].sort((a, b) => b[metric] - a[metric]);
  return (
    <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
      <Card className="card-pad" id="area-chart">
        <div className="mb-4"><Segmented label="指標" value={metric} onChange={setMetric} options={[{ value: "sales", label: "売上金額" }, { value: "transactions", label: "レシート数" }, { value: "buyers", label: "購入者数" }, { value: "avgBasket", label: "客単価" }]} /></div>
        <div className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 0 }}>
              <CartesianGrid horizontal={false} strokeDasharray="3 3" />
              <XAxis type="number" tickFormatter={axisShort} tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey="area" tickLine={false} axisLine={false} width={48} />
              <Tooltip content={<ChartTooltip format={fmt} />} cursor={{ fill: "color-mix(in srgb, var(--brand) 8%, transparent)" }} />
              <Bar dataKey={metric} name="値" radius={[0, 6, 6, 0]} barSize={34}>{rows.map((_, i) => <Cell key={i} fill={["#11567f", "#29b5e8", "#7fd3f3"][i] ?? "#29b5e8"} />)}</Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <Card className="card-pad" id="area-table">
        <CardHead title="エリア別 詳細" />
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th className="l">エリア</th><th>店舗数</th><th>売上金額</th><th>レシート数</th><th>購入者数</th><th>客単価</th></tr></thead>
            <tbody>{data.area.map((r) => <tr key={r.area}><td className="l font-semibold">{r.area}</td><td>{r.stores}</td><td>{yen(r.sales)}</td><td>{num(r.transactions)}</td><td>{num(r.buyers)}</td><td>{yen(r.avgBasket)}</td></tr>)}</tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function BehaviorTab({ data }: { data: Data }) {
  const [axis, setAxis] = useState<"dow" | "hour">("dow");
  const [metric, setMetric] = useState<"transactions" | "sales" | "buyers">("transactions");
  const rows = axis === "dow" ? data.dow : data.hour;
  const peak = rows.reduce((p, r) => (r[metric] > p[metric] ? r : p), rows[0]);
  const fmt = (v: number) => (metric === "sales" ? yenJp(v) : jp(v));
  return (
    <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
      <Card className="card-pad" id="behavior-chart">
        <div className="mb-4 flex flex-wrap gap-x-5 gap-y-3">
          <Segmented label="切り口" value={axis} onChange={setAxis} options={[{ value: "dow", label: "曜日別" }, { value: "hour", label: "時間帯別" }]} />
          <Segmented label="指標" value={metric} onChange={setMetric} options={[{ value: "transactions", label: "レシート数" }, { value: "sales", label: "売上金額" }, { value: "buyers", label: "購入者数" }]} />
        </div>
        <div className="h-[320px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} />
              <YAxis tickFormatter={axisShort} tickLine={false} axisLine={false} width={48} />
              <Tooltip content={<ChartTooltip format={fmt} />} cursor={{ fill: "color-mix(in srgb, var(--brand) 8%, transparent)" }} />
              <Bar dataKey={metric} name="値" radius={[5, 5, 0, 0]}>{rows.map((r) => <Cell key={r.key} fill={r.key === peak?.key ? "#f5a524" : "#29b5e8"} />)}</Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-[12px] text-[var(--muted)]">※ ピーク（{peak?.label}）をオレンジで強調しています。</p>
      </Card>
      <Card className="card-pad" id="behavior-table">
        <CardHead title={`${axis === "dow" ? "曜日" : "時間帯"}別 詳細`} />
        <div className="tbl-wrap max-h-[400px]">
          <table className="tbl">
            <thead><tr><th className="l">{axis === "dow" ? "曜日" : "時間帯"}</th><th>レシート数</th><th>売上金額</th><th>購入者数</th><th>客単価</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.key}><td className="l font-semibold">{r.label}</td><td>{num(r.transactions)}</td><td>{yen(r.sales)}</td><td>{num(r.buyers)}</td><td>{yen(r.transactions ? r.sales / r.transactions : 0)}</td></tr>)}</tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function FreqTab({ data }: { data: Data }) {
  const [mid, setMid] = useState(3);
  const [heavy, setHeavy] = useState(10);
  const segs = useMemo(() => {
    const def = [
      { name: "ライト", rule: `1〜${mid - 1}日`, test: (d: number) => d < mid },
      { name: "ミドル", rule: `${mid}〜${heavy - 1}日`, test: (d: number) => d >= mid && d < heavy },
      { name: "ヘビー", rule: `${heavy}日以上`, test: (d: number) => d >= heavy },
    ];
    const tb = data.freqRaw.reduce((s, f) => s + f.buyers, 0); const ts = data.freqRaw.reduce((s, f) => s + f.sales, 0);
    return def.map((d) => {
      const rows = data.freqRaw.filter((f) => d.test(f.days));
      const b = rows.reduce((s, f) => s + f.buyers, 0); const sl = rows.reduce((s, f) => s + f.sales, 0);
      return { ...d, buyers: b, share: tb ? b / tb : 0, sales: sl, salesShare: ts ? sl / ts : 0 };
    });
  }, [data, mid, heavy]);
  return (
    <div className="space-y-5">
      <Card className="card-pad" id="segment-definition">
        <div className="flex flex-wrap items-center gap-4 text-[13px]">
          <span className="font-bold">セグメント定義（期間内の購入日数）</span>
          <span className="chip">ライト 1〜{mid - 1}日</span>
          <label className="flex items-center gap-2">ミドル <input type="number" min={2} max={heavy - 1} value={mid} onChange={(e) => setMid(Math.max(2, Math.min(heavy - 1, Number(e.target.value))))} className="input h-8 w-16" />日〜</label>
          <label className="flex items-center gap-2">ヘビー <input type="number" min={mid + 1} max={60} value={heavy} onChange={(e) => setHeavy(Math.max(mid + 1, Math.min(60, Number(e.target.value))))} className="input h-8 w-16" />日以上</label>
        </div>
      </Card>
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <Card className="card-pad" id="frequency-distribution">
          <CardHead title="購入日数の分布" sub="期間内に何日買い物に来たか（会員）" />
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.freq} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="count" tickLine={false} axisLine={false} />
                <YAxis tickFormatter={axisShort} tickLine={false} axisLine={false} width={48} />
                <Tooltip content={<ChartTooltip format={(v) => jp(v, "人")} />} cursor={{ fill: "color-mix(in srgb, var(--brand) 8%, transparent)" }} />
                <Bar dataKey="buyers" name="購入者数" radius={[5, 5, 0, 0]} fill="#29b5e8" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="card-pad" id="segment-mix">
          <CardHead title="セグメント構成" sub="人数と売上の構成比" />
          <div className="grid grid-cols-2 gap-2">
            {(["share", "salesShare"] as const).map((k) => (
              <div key={k} className="text-center">
                <div className="h-[170px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={segs} dataKey={k} nameKey="name" innerRadius="58%" outerRadius="95%" stroke="none" paddingAngle={2} isAnimationActive={false}>
                        {segs.map((_, i) => <Cell key={i} fill={SEG_COLORS[i]} />)}
                      </Pie>
                      <Tooltip content={<ChartTooltip format={(v) => pct(v)} />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="text-[12px] font-semibold text-[var(--muted)]">{k === "share" ? "人数" : "売上"}</div>
              </div>
            ))}
          </div>
          <div className="tbl-wrap mt-3">
            <table className="tbl">
              <thead><tr><th className="l">セグメント</th><th className="l">定義</th><th>購入者数</th><th>構成比</th><th>売上構成比</th></tr></thead>
              <tbody>{segs.map((s, i) => <tr key={s.name}><td className="l font-semibold"><span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: SEG_COLORS[i] }} />{s.name}</span></td><td className="l text-[var(--muted)]">{s.rule}</td><td>{num(s.buyers)}</td><td>{pct(s.share)}</td><td>{pct(s.salesShare)}</td></tr>)}</tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
