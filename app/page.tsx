"use client";

import Link from "next/link";
import { ArrowRight, BarChart3, Boxes, ArrowLeftRight, Receipt, ShoppingBasket, ShoppingCart, Sparkles, Tag, Target, TrendingUp, Users, Wallet } from "lucide-react";
import { Area, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Page } from "@/components/page";
import { Card, CardHead, ChartTooltip, Kpi } from "@/components/ui";
import { useApp } from "@/components/app-context";
import { useQuery } from "@/lib/source";
import { axisShort, jp, monthLabel, pct, shortMonth, yen, yenJp } from "@/lib/format";
import { SERIES } from "@/lib/palette";

const TAG_COLOR: Record<string, string> = { ブランド: "#8b5cf6", 店舗: "#f07167", バスケット: "#14b8a6", 顧客: "#29b5e8", 季節: "#f5a524" };

export default function Overview() {
  const { engine } = useApp();
  const { data } = useQuery(engine, (e) => e.overview(), []);
  return (
    <Page title="概況" subtitle="はれのひマート 全24店 · 最新月の実績と注目ポイント">
      {!data ? null : (
        <div className="space-y-6">
          <section className="hero-banner rise px-6 py-7 sm:px-9 sm:py-9" id="overview-hero">
            <div className="relative z-10 grid gap-8 lg:grid-cols-[1.25fr_1fr] lg:items-center">
              <div>
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold tracking-[.14em] text-sky-100">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#5fd3f8]" />RETAIL · ID-POS ANALYTICS
                </div>
                <h1 className="text-[28px] font-bold leading-tight tracking-tight sm:text-[34px]">
                  レシートの1行から、<br /><span className="bg-gradient-to-r from-[#7fe0ff] to-[#b9f3e4] bg-clip-text text-transparent">売場の次の一手を。</span>
                </h1>
                <p className="mt-3 max-w-xl text-[14px] leading-relaxed text-sky-50/80">
                  売れ筋と死に筋、買っている人、一緒に買われる商品、ブランドの乗り換え。会員 ID 付きの POS データを、条件を変えながら同じ画面で深掘りできます。
                </p>
                <div className="mt-5 flex flex-wrap gap-2.5">
                  <Link href="/analysis/conditions" className="btn btn-brand">条件を決めて分析する<ArrowRight size={15} /></Link>
                  <Link href="/ask" className="btn border border-white/25 bg-white/10 text-white hover:bg-white/15"><Sparkles size={15} />自然言語で質問する</Link>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: "店舗", value: `${data.totals.stores}`, unit: "店", sub: "関東・東海・近畿" },
                  { label: "会員", value: jp(data.totals.members), unit: "人", sub: "ID 付き POS" },
                  { label: "レシート", value: jp(data.totals.receipts), unit: "件", sub: "直近2年" },
                ].map((t) => (
                  <div key={t.label} className="rounded-2xl border border-white/15 bg-white/[.07] p-4 backdrop-blur">
                    <div className="text-[11px] font-semibold text-sky-100/70">{t.label}</div>
                    <div className="mt-1 text-[24px] font-bold tracking-tight">{t.value}<span className="ml-0.5 text-[12px] font-semibold text-sky-100/70">{t.unit}</span></div>
                    <div className="text-[11px] text-sky-100/55">{t.sub}</div>
                  </div>
                ))}
                <div className="col-span-3 rounded-2xl border border-white/15 bg-white/[.07] px-4 py-3 text-[12px] text-sky-50/80">
                  最新月 <b className="text-white">{monthLabel(data.month)}</b> の売上は <b className="text-white">{yenJp(data.kpis.sales.cur)}</b>。
                  前月比 <b className={data.kpis.sales.cur >= data.kpis.sales.prev ? "text-emerald-300" : "text-rose-300"}>{((data.kpis.sales.cur / data.kpis.sales.prev - 1) * 100).toFixed(1)}%</b>。
                </div>
              </div>
            </div>
          </section>

          <section id="kpis-latest-month">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-[17px] font-bold">{monthLabel(data.month)}の概況</h2>
              <span className="text-[12px] text-[var(--muted)]">前月（{monthLabel(data.prevMonth)}）比 · 下段は直近12か月の推移</span>
            </div>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
              <Kpi label="売上金額" icon={<Wallet size={15} />} value={yenJp(data.kpis.sales.cur)} cur={data.kpis.sales.cur} prev={data.kpis.sales.prev} deltaLabel="前月比" spark={data.spark.map((s) => s.sales)} color={SERIES[0]} />
              <Kpi label="レシート数" icon={<Receipt size={15} />} value={jp(data.kpis.receipts.cur)} unit="件" cur={data.kpis.receipts.cur} prev={data.kpis.receipts.prev} deltaLabel="前月比" spark={data.spark.map((s) => s.receipts)} color={SERIES[1]} />
              <Kpi label="客単価" icon={<ShoppingCart size={15} />} value={yen(data.kpis.avgSpend.cur)} cur={data.kpis.avgSpend.cur} prev={data.kpis.avgSpend.prev} deltaLabel="前月比" spark={data.spark.map((s) => s.avgSpend)} color={SERIES[2]} />
              <Kpi label="販売点数" icon={<Boxes size={15} />} value={jp(data.kpis.items.cur)} unit="点" cur={data.kpis.items.cur} prev={data.kpis.items.prev} deltaLabel="前月比" spark={data.spark.map((s) => s.items)} color={SERIES[3]} />
              <Kpi label="会員レシート比率" icon={<Users size={15} />} value={pct(data.kpis.memberShare.cur)} cur={data.kpis.memberShare.cur} prev={data.kpis.memberShare.prev} deltaLabel="前月比" spark={data.spark.map((s) => s.memberShare)} color={SERIES[5]} />
              <Kpi label="PB 売上比率" icon={<Tag size={15} />} value={pct(data.kpis.pbShare.cur)} cur={data.kpis.pbShare.cur} prev={data.kpis.pbShare.prev} deltaLabel="前月比" spark={data.spark.map((s) => s.pbShare)} color={SERIES[4]} />
            </div>
          </section>

          <div className="grid gap-6 xl:grid-cols-[1.7fr_1fr]">
            <Card className="card-pad" id="monthly-sales-trend">
              <CardHead title="月次売上の推移" sub="面: 当年 / 破線: 前年同月" right={<span className="chip">24か月</span>} />
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={data.trend} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="ov-sales" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#29b5e8" stopOpacity={0.45} />
                        <stop offset="100%" stopColor="#29b5e8" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" />
                    <XAxis dataKey="month" tickFormatter={shortMonth} tickLine={false} axisLine={false} interval={2} />
                    <YAxis tickFormatter={axisShort} tickLine={false} axisLine={false} width={48} />
                    <Tooltip content={<ChartTooltip format={(v) => yenJp(v)} labelFormat={monthLabel} />} />
                    <Area type="monotone" dataKey="sales" name="売上" stroke="#1590c4" strokeWidth={2.4} fill="url(#ov-sales)" />
                    <Line type="monotone" dataKey="lastYear" name="前年同月" stroke="#f5a524" strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card className="card-pad" id="department-mix">
              <CardHead title="部門別の売上構成" sub={`${monthLabel(data.month)} · 金額ベース`} />
              <div className="grid grid-cols-[150px_1fr] items-center gap-3 sm:grid-cols-[170px_1fr]">
                <div className="h-[170px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={data.depts} dataKey="sales" nameKey="name" innerRadius="62%" outerRadius="98%" paddingAngle={1.5} stroke="none" isAnimationActive={false}>
                        {data.depts.map((_, i) => <Cell key={i} fill={SERIES[i % SERIES.length]} />)}
                      </Pie>
                      <Tooltip content={<ChartTooltip format={(v) => yenJp(v)} />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="space-y-1.5 text-[12.5px]">
                  {data.depts.map((d, i) => {
                    const total = data.depts.reduce((s, x) => s + x.sales, 0);
                    return (
                      <li key={d.name} className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SERIES[i % SERIES.length] }} />
                        <span className="flex-1 text-[var(--ink-2)]">{d.name}</span>
                        <span className="num font-semibold">{pct(d.sales / total)}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </Card>
          </div>

          <section id="what-stands-out">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-[17px] font-bold">注目ポイント</h2>
              <span className="text-[12px] text-[var(--muted)]">このサンプルに仕込んだ傾向です。各画面で確かめられます</span>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
              {data.findings.map((f) => (
                <Link key={f.id} href={f.href} className="card rise group flex flex-col p-4 transition hover:-translate-y-0.5 hover:border-[var(--brand)]">
                  <span className="pill mb-2 w-fit" style={{ background: `color-mix(in srgb, ${TAG_COLOR[f.tag]} 15%, transparent)`, color: TAG_COLOR[f.tag] }}>{f.tag}</span>
                  <div className="text-[14px] font-bold leading-snug text-[var(--ink)]">{f.title}</div>
                  <p className="mt-1.5 flex-1 text-[12.5px] leading-relaxed text-[var(--ink-2)]">{f.detail}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--brand-ink)]">確かめる<ArrowRight size={13} className="transition group-hover:translate-x-0.5" /></span>
                </Link>
              ))}
            </div>
          </section>

          <section id="analysis-menu">
            <h2 className="mb-3 text-[17px] font-bold">分析メニュー</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {[
                { href: "/analysis/abc", icon: BarChart3, title: "ABC分析", desc: "売上構成とランク分類" },
                { href: "/analysis/attributes", icon: Users, title: "顧客属性", desc: "性年代・エリア・頻度" },
                { href: "/analysis/trend", icon: TrendingUp, title: "トレンド", desc: "推移と前年比較" },
                { href: "/analysis/basket", icon: ShoppingBasket, title: "バスケット", desc: "併売とリフト" },
                { href: "/brand/profiling", icon: Target, title: "プロファイリング", desc: "ブランドの購買者像" },
                { href: "/brand/switching", icon: ArrowLeftRight, title: "スイッチング", desc: "ブランド間の移動" },
                { href: "/ask", icon: Sparkles, title: "Ask ShelfSight", desc: "自然言語で質問" },
                { href: "/analysis/conditions", icon: ArrowRight, title: "分析条件", desc: "期間・店舗・商品・会員" },
              ].map((m) => (
                <Link key={m.href} href={m.href} className="card group flex items-center gap-3 p-3.5 transition hover:border-[var(--brand)]">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--brand)_13%,transparent)] text-[var(--brand-ink)]"><m.icon size={18} /></span>
                  <span><span className="block text-[13.5px] font-bold">{m.title}</span><span className="block text-[11.5px] text-[var(--muted)]">{m.desc}</span></span>
                </Link>
              ))}
            </div>
          </section>
        </div>
      )}
    </Page>
  );
}
