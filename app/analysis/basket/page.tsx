"use client";

import { Info, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Page } from "@/components/page";
import { ConditionBar } from "@/components/condition-bar";
import { Card, CardHead, Kpi, PageHeader, Segmented, Skeleton } from "@/components/ui";
import { useApp } from "@/components/app-context";
import { useQuery } from "@/lib/source";
import { jp, pct } from "@/lib/format";
import { cn } from "@/lib/utils";

const QUICK = ["豆腐", "カレールー", "鍋つゆ", "ビール", "食パン", "パスタ"];

export default function BasketPage() {
  const { engine, conditions } = useApp();
  const [level, setLevel] = useState<"minor" | "item">("minor");
  const [anchor, setAnchor] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const minors = engine?.m.minors ?? [];
  const items = engine?.m.items ?? [];
  const anchorIdx = anchor ?? (level === "minor" ? Math.max(0, minors.findIndex((m) => m.name === "豆腐")) : Math.max(0, items.findIndex((i) => i.name.includes("絹ごし豆腐"))));
  const { data, loading } = useQuery(engine, (e) => e.basket(conditions, level, anchorIdx), [conditions, level, anchorIdx]);
  const options = useMemo(() => {
    const list = level === "minor" ? minors.map((m, i) => ({ i, name: m.name, sub: engine?.m.middles[m.middle].name ?? "" })) : items.map((it, i) => ({ i, name: it.name, sub: engine?.m.minors[it.minor].name ?? "" }));
    return list.filter((o) => !q || o.name.includes(q) || o.sub.includes(q)).slice(0, 60);
  }, [level, minors, items, q, engine]);
  const maxLift = Math.max(2, ...(data?.rows.map((r) => r.lift) ?? [2]));
  return (
    <Page title="バスケット" subtitle="一緒に買われている商品から、売場・販促・クロスセルを考える">
      <PageHeader eyebrow="MARKET BASKET" title="バスケット分析" desc="基準の商品（またはカテゴリ）を含むレシートで、他に何が一緒に買われているかを見ます。期間・店舗・顧客の条件が反映されます。" />
      <ConditionBar />
      <div className="grid gap-5 xl:grid-cols-[320px_1fr]">
        <Card className="card-pad h-fit" id="basket-anchor">
          <div className="card-title mb-3">基準を選ぶ</div>
          <Segmented value={level} onChange={(v) => { setLevel(v); setAnchor(null); setQ(""); }} options={[{ value: "minor", label: "小分類" }, { value: "item", label: "商品" }]} />
          <div className="mt-3 flex flex-wrap gap-1.5">
            {level === "minor" && QUICK.map((name) => { const i = minors.findIndex((m) => m.name === name); return <button key={name} className={cn("chip", anchorIdx === i && "chip-on")} onClick={() => setAnchor(i)}>{name}</button>; })}
          </div>
          <div className="relative mt-3"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" /><input className="input pl-8" placeholder={level === "minor" ? "小分類を検索" : "商品名を検索"} value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <ul className="mt-2 max-h-[380px] overflow-y-auto rounded-xl border border-[var(--line)]">
            {options.map((o) => (
              <li key={o.i}><button onClick={() => setAnchor(o.i)} className={cn("flex w-full items-center justify-between gap-2 border-b border-[var(--line)] px-3 py-2 text-left text-[13px] last:border-b-0", anchorIdx === o.i ? "bg-[color-mix(in_srgb,var(--brand)_12%,transparent)] font-semibold" : "hover:bg-[var(--surface-2)]")}>
                <span className="truncate">{o.name}</span><span className="shrink-0 text-[11px] text-[var(--muted)]">{o.sub}</span>
              </button></li>
            ))}
          </ul>
        </Card>
        <div className="min-w-0 space-y-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {data ? <>
              <Kpi label="基準" value={data.anchor.name.length > 12 ? data.anchor.name.slice(0, 12) + "…" : data.anchor.name} hint={data.anchor.path} />
              <Kpi label="基準を含むレシート" value={jp(data.anchor.receipts)} unit="件" hint={`全体の ${pct(data.anchor.share)}`} />
              <Kpi label="対象レシート" value={jp(data.totalReceipts)} unit="件" hint="期間・店舗・顧客条件を反映" />
              <Kpi label="リフト 1.5 以上" value={`${data.rows.filter((r) => r.lift >= 1.5).length}`} unit="件" hint="上位25件のうち" color="#14b8a6" />
            </> : Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[118px]" />)}
          </div>
          <Card className="card-pad" id="basket-rules">
            <CardHead title="一緒に買われているもの（リフト順）" sub="最低件数を満たす組み合わせのみ表示" right={<Legend />} />
            <div className={cn("tbl-wrap max-h-[520px] transition-opacity", loading && "opacity-50")}>
              <table className="tbl">
                <thead><tr><th>#</th><th className="l">併売{level === "minor" ? "カテゴリ" : "商品"}</th><th>同時購入</th><th>支持度</th><th>信頼度</th><th className="l">リフト</th></tr></thead>
                <tbody>{data?.rows.map((r, i) => (
                  <tr key={r.code}>
                    <td className="text-[var(--muted)]">{i + 1}</td>
                    <td className="l max-w-[280px]"><div className="truncate font-semibold">{r.name}</div><div className="truncate text-[11px] text-[var(--muted)]">{r.path}</div></td>
                    <td>{jp(r.together)}</td><td>{pct(r.support, 2)}</td><td>{pct(r.confidence)}</td>
                    <td className="l"><div className="flex items-center gap-2"><span className="relative h-2 w-24 overflow-hidden rounded-full bg-[var(--line)]"><span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(100, (r.lift / maxLift) * 100)}%`, background: r.lift >= 1.5 ? "#14b8a6" : r.lift >= 1.1 ? "#29b5e8" : "#94a3b8" }} /></span><b className="num">{r.lift.toFixed(2)}</b></div></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </Card>
          {data && <Heatmap labels={data.heat.labels} lift={data.heat.lift} />}
        </div>
      </div>
    </Page>
  );
}

function Legend() {
  return (
    <div className="group relative">
      <span className="chip cursor-help"><Info size={13} />指標の見方</span>
      <div className="invisible absolute right-0 top-9 z-20 w-[320px] rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3 text-[12px] leading-relaxed text-[var(--ink-2)] opacity-0 shadow-xl transition group-hover:visible group-hover:opacity-100">
        <b>支持度</b>：全レシートのうち両方を含む割合<br /><b>信頼度</b>：基準を含むレシートのうち、それも含む割合<br /><b>リフト</b>：信頼度 ÷ それ単体を含むレシートの割合。1 より大きいほど「一緒に買われやすい」
      </div>
    </div>
  );
}

function Heatmap({ labels, lift }: { labels: string[]; lift: number[][] }) {
  const color = (v: number) => {
    if (!v) return "var(--surface-2)";
    if (v >= 1) return `color-mix(in srgb, #14b8a6 ${Math.min(85, Math.round((v - 1) * 45) + 8)}%, var(--surface))`;
    return `color-mix(in srgb, #f07167 ${Math.min(60, Math.round((1 - v) * 90))}%, var(--surface))`;
  };
  return (
    <Card className="card-pad" id="basket-heatmap">
      <CardHead title="カテゴリ間のリフト（ヒートマップ）" sub="日常的なカテゴリどうしの組み合わせ。緑が濃いほど一緒に買われやすい" />
      <div className="overflow-x-auto">
        <div className="grid min-w-[620px] gap-[3px]" style={{ gridTemplateColumns: `96px repeat(${labels.length}, minmax(0, 1fr))` }}>
          <div />
          {labels.map((l) => <div key={l} className="truncate pb-1 text-center text-[10.5px] font-semibold text-[var(--muted)]" title={l}>{l}</div>)}
          {labels.map((row, i) => (
            <div key={row} className="contents">
              <div className="truncate pr-2 text-right text-[11.5px] font-semibold leading-[32px] text-[var(--ink-2)]">{row}</div>
              {labels.map((col, j) => (
                <div key={col} title={`${row} × ${col}: ${lift[i][j] ? lift[i][j].toFixed(2) : "—"}`} className="grid h-[32px] place-items-center rounded-md text-[10.5px] font-semibold text-[var(--ink)]" style={{ background: i === j ? "transparent" : color(lift[i][j]) }}>
                  {i === j ? "" : lift[i][j] ? lift[i][j].toFixed(1) : ""}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}
