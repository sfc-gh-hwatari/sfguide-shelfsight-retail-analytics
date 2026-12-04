"use client";

import { useMemo, useState } from "react";
import { Page } from "@/components/page";
import { ConditionBar } from "@/components/condition-bar";
import { Card, CardHead, Kpi, PageHeader, Skeleton } from "@/components/ui";
import { useApp } from "@/components/app-context";
import { useQuery } from "@/lib/source";
import type { SwitchingResult } from "@/lib/types";
import { DATA_MAX, DATA_MIN } from "@/lib/conditions";
import { SERIES } from "@/lib/palette";
import { jp, num, pct } from "@/lib/format";
import { cn } from "@/lib/utils";

const PERIOD_PRESETS = [
  { name: "PB 発売前後（半年）", a: ["2025-03-01", "2025-08-31"], b: ["2025-09-01", "2026-02-28"] },
  { name: "直近半年 × 前年同期", a: ["2025-05-01", "2025-10-31"], b: ["2026-05-01", "2026-10-31"] },
  { name: "直近1年 × 前年", a: ["2024-11-01", "2025-10-31"], b: ["2025-11-01", "2026-10-31"] },
] as const;

export default function SwitchingPage() {
  const { engine, conditions } = useApp();
  const minors = useMemo(() => (engine ? engine.m.minors.map((m, i) => ({ ...m, i, n: engine.brandsOf(i).length })).filter((m) => m.n >= 2) : []), [engine]);
  const [minor, setMinor] = useState<number | null>(null);
  const [a, setA] = useState<[string, string]>([...PERIOD_PRESETS[0].a]);
  const [b, setB] = useState<[string, string]>([...PERIOD_PRESETS[0].b]);
  const minorIdx = minor ?? minors.find((m) => m.name === "プレーンヨーグルト")?.i ?? 0;
  const { data, loading } = useQuery(engine, (e) => e.switching(conditions, minorIdx, a, b), [conditions, minorIdx, a[0], a[1], b[0], b[1]]);
  return (
    <Page title="ブランド スイッチング" subtitle="期間Aと期間Bで、会員の主購入ブランドがどう入れ替わったか">
      <PageHeader eyebrow="BRAND SWITCHING" title="ブランド スイッチング" desc="期間内にそのカテゴリで最も多く買ったブランドを、会員ごとの「主購入ブランド」とします。2つの期間で比べて、継続・切り替え・新規・離反に分けます。" />
      <ConditionBar />
      <Card className="card-pad mb-5" id="switching-picker">
        <div className="grid gap-4 lg:grid-cols-[240px_1fr_1fr]">
          <label className="block">
            <span className="mb-1.5 block text-[12px] font-bold text-[var(--muted)]">カテゴリ（小分類）</span>
            <select className="input" value={minorIdx} onChange={(e) => setMinor(Number(e.target.value))}>
              {minors.map((m) => <option key={m.code} value={m.i}>{m.name}（{m.n}ブランド）</option>)}
            </select>
          </label>
          <PeriodInput label="期間 A（前）" color="#94a3b8" value={a} onChange={setA} />
          <PeriodInput label="期間 B（後）" color="#29b5e8" value={b} onChange={setB} />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {PERIOD_PRESETS.map((p) => <button key={p.name} className={cn("chip", a[0] === p.a[0] && b[0] === p.b[0] && "chip-on")} onClick={() => { setA([...p.a]); setB([...p.b]); }}>{p.name}</button>)}
        </div>
      </Card>
      {!data ? <Skeleton className="h-[520px]" /> : (
        <div className={cn("space-y-5 transition-opacity", loading && "opacity-50")}>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Kpi label="継続（同じブランド）" value={jp(data.retained)} unit="人" hint={`両期間購入者の ${pct(data.retained / Math.max(1, data.retained + data.switched))}`} color="#11567f" />
            <Kpi label="切り替え" value={jp(data.switched)} unit="人" hint={`両期間購入者の ${pct(data.switched / Math.max(1, data.retained + data.switched))}`} color="#f5a524" />
            <Kpi label="新規（Bのみ購入）" value={jp(data.added)} unit="人" hint={`B 購入者 ${jp(data.buyersB)}人`} color="#14b8a6" />
            <Kpi label="離反（Aのみ購入）" value={jp(data.lost)} unit="人" hint={`A 購入者 ${jp(data.buyersA)}人`} color="#f07167" />
          </div>
          <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
            <Card className="card-pad" id="switching-flow">
              <CardHead title="ブランド間の移動" sub={`${data.category} · 左: 期間A の主購入ブランド → 右: 期間B`} />
              <Flow data={data} />
            </Card>
            <Card className="card-pad" id="switching-matrix">
              <CardHead title="移動マトリクス（人）" sub="行: 期間A → 列: 期間B。対角は継続" />
              <Matrix data={data} />
            </Card>
          </div>
          <Card className="card-pad" id="switching-by-brand">
            <CardHead title="ブランド別の増減" sub="純増 = 期間B の購入者数 − 期間A の購入者数" />
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th className="l">ブランド</th><th>A 購入者</th><th>B 購入者</th><th>継続</th><th>他から獲得</th><th>他へ流出</th><th>新規</th><th>離反</th><th className="l">純増</th></tr></thead>
                <tbody>{[...data.byBrand].sort((x, y) => y.net - x.net).map((r) => {
                  const maxAbs = Math.max(...data.byBrand.map((x) => Math.abs(x.net)), 1);
                  return (
                    <tr key={r.brand}>
                      <td className="l font-semibold"><span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: SERIES[data.brands.indexOf(r.brand) % SERIES.length] }} />{r.brand}</span></td>
                      <td>{num(r.buyersA)}</td><td>{num(r.buyersB)}</td><td>{num(r.retained)}</td>
                      <td className="up">+{num(r.gainedFrom)}</td><td className="down">−{num(r.lostTo)}</td><td>{num(r.newBuyers)}</td><td>{num(r.lapsed)}</td>
                      <td className="l"><div className="flex items-center gap-2"><div className="relative h-2.5 w-36 rounded-full bg-[var(--surface-2)]"><span className="absolute top-0 h-full w-px bg-[var(--line-2)]" style={{ left: "50%" }} /><span className="absolute top-0 h-full rounded-full" style={{ left: r.net >= 0 ? "50%" : `${50 - (Math.abs(r.net) / maxAbs) * 50}%`, width: `${(Math.abs(r.net) / maxAbs) * 50}%`, background: r.net >= 0 ? "#14b8a6" : "#f07167" }} /></div><b className={cn("num", r.net >= 0 ? "up" : "down")}>{r.net >= 0 ? "+" : "−"}{num(Math.abs(r.net))}</b></div></td>
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </Page>
  );
}

function PeriodInput({ label, color, value, onChange }: { label: string; color: string; value: [string, string]; onChange: (v: [string, string]) => void }) {
  return (
    <div>
      <span className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold text-[var(--muted)]"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />{label}</span>
      <div className="flex items-center gap-2">
        <input type="date" className="input" min={DATA_MIN} max={DATA_MAX} value={value[0]} onChange={(e) => onChange([e.target.value, value[1]])} />
        <span className="text-[var(--muted)]">〜</span>
        <input type="date" className="input" min={DATA_MIN} max={DATA_MAX} value={value[1]} onChange={(e) => onChange([value[0], e.target.value])} />
      </div>
    </div>
  );
}

/** Two-column flow diagram: bands from period-A brands (left) to period-B brands (right). */
function Flow({ data }: { data: SwitchingResult }) {
  const W = 640, H = 360, nodeW = 14, gap = 14, padX = 120;
  const n = data.brands.length;
  const leftTotals = data.brands.map((_, i) => data.matrix[i].reduce((s, v) => s + v, 0));
  const rightTotals = data.brands.map((_, j) => data.matrix.reduce((s, row) => s + row[j], 0));
  const total = Math.max(1, leftTotals.reduce((s, v) => s + v, 0));
  const scale = (H - gap * (n - 1)) / total;
  const ys = (tot: number[]) => { let y = 0; return tot.map((t) => { const top = y; y += t * scale + gap; return top; }); };
  const ly = ys(leftTotals); const ry = ys(rightTotals);
  const lOff = [...ly]; const rOff = [...ry];
  const bands: { d: string; color: string; w: number; from: string; to: string; v: number }[] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const v = data.matrix[i][j]; if (!v) continue;
    const h = v * scale; const y0 = lOff[i] + h / 2; const y1 = rOff[j] + h / 2; lOff[i] += h; rOff[j] += h;
    const x0 = padX + nodeW, x1 = W - padX - nodeW, cx = (x0 + x1) / 2;
    bands.push({ d: `M${x0},${y0} C${cx},${y0} ${cx},${y1} ${x1},${y1}`, color: SERIES[i % SERIES.length], w: Math.max(1, h), from: data.brands[i], to: data.brands[j], v });
  }
  const [hover, setHover] = useState<number | null>(null);
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="ブランド間の移動">
        {bands.map((b, k) => (
          <path key={k} d={b.d} fill="none" stroke={b.color} strokeWidth={b.w} strokeOpacity={hover === null ? (b.from === b.to ? 0.28 : 0.5) : hover === k ? 0.8 : 0.1} onMouseEnter={() => setHover(k)} onMouseLeave={() => setHover(null)} style={{ transition: "stroke-opacity .15s" }}>
            <title>{`${b.from} → ${b.to}: ${num(b.v)}人`}</title>
          </path>
        ))}
        {data.brands.map((br, i) => leftTotals[i] > 0 && (
          <g key={`l${br}`}>
            <rect x={padX} y={ly[i]} width={nodeW} height={Math.max(2, leftTotals[i] * scale)} rx={3} fill={SERIES[i % SERIES.length]} />
            <text x={padX - 8} y={ly[i] + (leftTotals[i] * scale) / 2} textAnchor="end" dominantBaseline="middle" className="fill-[var(--ink)] text-[12px] font-semibold">{br}</text>
            <text x={padX - 8} y={ly[i] + (leftTotals[i] * scale) / 2 + 15} textAnchor="end" dominantBaseline="middle" className="fill-[var(--muted)] text-[10.5px]">{jp(leftTotals[i])}人</text>
          </g>
        ))}
        {data.brands.map((br, j) => rightTotals[j] > 0 && (
          <g key={`r${br}`}>
            <rect x={W - padX - nodeW} y={ry[j]} width={nodeW} height={Math.max(2, rightTotals[j] * scale)} rx={3} fill={SERIES[j % SERIES.length]} />
            <text x={W - padX + 8} y={ry[j] + (rightTotals[j] * scale) / 2} dominantBaseline="middle" className="fill-[var(--ink)] text-[12px] font-semibold">{br}</text>
            <text x={W - padX + 8} y={ry[j] + (rightTotals[j] * scale) / 2 + 15} dominantBaseline="middle" className="fill-[var(--muted)] text-[10.5px]">{jp(rightTotals[j])}人</text>
          </g>
        ))}
      </svg>
      <div className="mt-2 flex justify-between text-[11.5px] font-semibold text-[var(--muted)]"><span>期間A {data.periodA}</span><span>期間B {data.periodB}</span></div>
      {hover !== null && <div className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-[12px] shadow-lg"><b>{bands[hover].from}</b> → <b>{bands[hover].to}</b>　{num(bands[hover].v)}人</div>}
      <p className="mt-2 text-[11.5px] text-[var(--muted)]">両期間ともこのカテゴリを買った会員のみ。帯の太さは人数です。</p>
    </div>
  );
}

function Matrix({ data }: { data: SwitchingResult }) {
  const max = Math.max(1, ...data.matrix.flat());
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-[3px] text-[12px]">
        <thead><tr><th className="text-left text-[11px] font-semibold text-[var(--muted)]">A ＼ B</th>{data.brands.map((b) => <th key={b} className="px-1 text-center text-[11px] font-semibold text-[var(--muted)]">{b}</th>)}</tr></thead>
        <tbody>{data.brands.map((row, i) => (
          <tr key={row}>
            <td className="whitespace-nowrap pr-2 text-[12px] font-semibold">{row}</td>
            {data.brands.map((col, j) => {
              const v = data.matrix[i][j]; const diag = i === j;
              return <td key={col} className="num h-12 min-w-[78px] rounded-lg text-center font-semibold" style={{ background: v ? `color-mix(in srgb, ${diag ? "#11567f" : "#f5a524"} ${Math.round(8 + (v / max) * 62)}%, var(--surface))` : "var(--surface-2)", color: v / max > 0.55 ? "#fff" : "var(--ink)" }}>{v ? jp(v) : "—"}</td>;
            })}
          </tr>
        ))}</tbody>
      </table>
      <div className="mt-3 flex gap-4 text-[11.5px] text-[var(--muted)]"><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-[#11567f]" />継続</span><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-[#f5a524]" />切り替え</span></div>
    </div>
  );
}
