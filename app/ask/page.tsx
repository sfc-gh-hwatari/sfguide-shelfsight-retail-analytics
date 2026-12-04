"use client";

import { ArrowUp, Check, ChevronDown, Code2, Database, Loader2, MessageSquareText, RotateCcw, ShieldCheck, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Page } from "@/components/page";
import { ChartTooltip } from "@/components/ui";
import { useApp } from "@/components/app-context";
import { QUESTIONS, formatCell, matchQuestion } from "@/lib/ask";
import type { AskAnswer } from "@/lib/types";
import { axisShort, shortMonth } from "@/lib/format";
import { cn } from "@/lib/utils";

interface Turn { id: string; question: string; answer?: AskAnswer; step: number; unknown?: boolean; startedAt: number }

export default function AskPage() {
  const { engine } = useApp();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const busy = turns.some((t) => t.answer === undefined && !t.unknown);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [turns]);

  const ask = (q: string) => {
    if (!engine || busy || !q.trim()) return;
    setText("");
    const id = `t${Date.now()}`;
    const match = matchQuestion(q);
    setTurns((ts) => [...ts, { id, question: q.trim(), step: 0, unknown: !match, startedAt: Date.now() }]);
    if (!match) return;
    // Replay the prepared answer in stages so it reads like a live run (about 4-8 s in total).
    const answer = match.build(engine);
    const total = 4000 + Math.random() * 4000;
    const per = total / answer.steps.length;
    answer.steps.forEach((_, i) => {
      window.setTimeout(() => setTurns((ts) => ts.map((t) => (t.id === id ? { ...t, step: i + 1 } : t))), per * (i + 1));
    });
    window.setTimeout(() => setTurns((ts) => ts.map((t) => (t.id === id ? { ...t, answer } : t))), total + 200);
  };

  return (
    <Page title="Ask ShelfSight" subtitle="自然言語で質問すると、SQL を生成して答えます（サンプルモードでは用意した質問に回答）">
      <div className="mx-auto grid max-w-[1180px] gap-6 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          {turns.length === 0 ? (
            <div className="rise card overflow-hidden">
              <div className="hero-banner rounded-none px-7 py-8">
                <div className="relative z-10">
                  <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold tracking-[.14em] text-sky-100"><Sparkles size={12} />CORTEX ANALYST STYLE</div>
                  <h1 className="text-[26px] font-bold tracking-tight">何を知りたいですか？</h1>
                  <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-sky-50/80">売上・顧客・併売・ブランドについて、日本語でそのまま質問できます。回答には、実行した SQL と結果の表が付きます。</p>
                </div>
              </div>
              <div className="grid gap-3 p-5 sm:grid-cols-2">
                {QUESTIONS.map((q) => (
                  <button key={q.id} onClick={() => ask(q.question)} disabled={!engine} className="group flex items-start gap-3 rounded-xl border border-[var(--line)] p-3.5 text-left transition hover:-translate-y-0.5 hover:border-[var(--brand)] hover:shadow-md">
                    <MessageSquareText size={17} className="mt-0.5 shrink-0 text-[var(--brand)]" />
                    <span className="text-[13.5px] font-semibold leading-snug">{q.question}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {turns.map((t) => <TurnView key={t.id} turn={t} onAsk={ask} />)}
              <div ref={endRef} />
            </div>
          )}
          <form className="sticky bottom-4 mt-6" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
            <div className="card flex items-center gap-2 p-2 pl-4 shadow-xl">
              <input className="h-10 flex-1 bg-transparent text-[14px] outline-none placeholder:text-[var(--muted)]" placeholder="例：エリア別の売上と客単価を前年同期と比べて" value={text} onChange={(e) => setText(e.target.value)} disabled={!engine} />
              <button type="submit" disabled={!text.trim() || busy} className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--navy)] text-white transition disabled:opacity-40" aria-label="送信">
                {busy ? <Loader2 size={17} className="animate-spin" /> : <ArrowUp size={17} />}
              </button>
            </div>
            {turns.length > 0 && <div className="mt-2 flex justify-end"><button type="button" onClick={() => setTurns([])} className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--muted)] hover:text-[var(--ink)]"><RotateCcw size={12} />会話をリセット</button></div>}
          </form>
        </div>
        <aside className="space-y-4">
          <div className="card rise p-4">
            <div className="mb-2 flex items-center gap-2 text-[13px] font-bold"><ShieldCheck size={15} className="text-[var(--good)]" />このデモについて</div>
            <p className="text-[12.5px] leading-relaxed text-[var(--ink-2)]">サンプルモードの回答は<b>事前に用意したもの</b>です。数値はこのブラウザ内で合成データから毎回計算しているため、各分析画面と一致します。</p>
            <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--ink-2)]">Live モードでは、Snowflake の Cortex Analyst がセマンティックビューをもとに SQL を生成して実行します。</p>
          </div>
          <div className="card rise p-4">
            <div className="mb-2 text-[13px] font-bold">質問の例</div>
            <ul className="space-y-1.5">
              {QUESTIONS.map((q) => (
                <li key={q.id}><button onClick={() => ask(q.question)} disabled={busy || !engine} className="w-full rounded-lg px-2 py-1.5 text-left text-[12.5px] text-[var(--ink-2)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)] disabled:opacity-50">{q.question}</button></li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </Page>
  );
}

function TurnView({ turn, onAsk }: { turn: Turn; onAsk: (q: string) => void }) {
  const steps = turn.answer?.steps ?? ["質問を解釈しています", "セマンティックビュー SHELFSIGHT_SV を確認しています", "SQL を生成しています", "Snowflake でクエリを実行しています", "結果を要約しています"];
  return (
    <div className="rise space-y-3">
      <div className="flex justify-end"><div className="max-w-[80%] rounded-2xl rounded-br-md bg-[var(--navy)] px-4 py-2.5 text-[14px] text-white shadow">{turn.question}</div></div>
      <div className="flex gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#5fd3f8] to-[#1590c4] text-white shadow"><Sparkles size={16} /></span>
        <div className="min-w-0 flex-1">
          {turn.unknown ? (
            <div className="card p-4 text-[13.5px] leading-relaxed">
              サンプルモードでは、用意した質問にだけ回答できます。次のような質問を試してください。
              <div className="mt-3 flex flex-wrap gap-2">{QUESTIONS.slice(0, 4).map((q) => <button key={q.id} className="chip hover:border-[var(--brand)]" onClick={() => onAsk(q.question)}>{q.question}</button>)}</div>
            </div>
          ) : !turn.answer ? (
            <div className="card p-4">
              <ol className="space-y-2">
                {steps.map((s, i) => (
                  <li key={s} className={cn("flex items-center gap-2.5 text-[13px] transition", i < turn.step ? "text-[var(--ink)]" : i === turn.step ? "text-[var(--ink)]" : "text-[var(--muted)] opacity-50")}>
                    <span className="grid h-5 w-5 place-items-center">
                      {i < turn.step ? <Check size={15} className="text-[var(--good)]" /> : i === turn.step ? <Loader2 size={15} className="animate-spin text-[var(--brand)]" /> : <span className="h-1.5 w-1.5 rounded-full bg-[var(--line-2)]" />}
                    </span>{s}
                  </li>
                ))}
              </ol>
              <p className="mt-3 border-t border-[var(--line)] pt-2.5 text-[11.5px] text-[var(--muted)]">サンプルモードでは、Live モードの処理の流れを再現して表示しています。</p>
            </div>
          ) : <AnswerView a={turn.answer} />}
        </div>
      </div>
    </div>
  );
}

function AnswerView({ a }: { a: AskAnswer }) {
  const [showSql, setShowSql] = useState(false);
  const yCol = a.columns.find((c) => c.key === a.chart?.y);
  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] bg-[var(--surface-2)] px-4 py-2 text-[11.5px]">
        <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 font-bold text-amber-700 dark:text-amber-300">サンプル回答（事前に用意）</span>
        {a.verified && <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-700 dark:text-emerald-300"><ShieldCheck size={12} />検証済みクエリ</span>}
        <span className="ml-auto inline-flex items-center gap-1 text-[var(--muted)]"><Database size={12} />数値はブラウザ内で再計算</span>
      </div>
      <div className="space-y-4 p-4">
        <div className="text-[14px] leading-[1.85] text-[var(--ink)] [&_p]:mb-2 [&_strong]:text-[var(--navy)] dark:[&_strong]:text-[var(--brand-ink)]">
          <ReactMarkdown>{a.answer}</ReactMarkdown>
        </div>
        {a.chart && yCol && (
          <div className="h-[230px] rounded-xl border border-[var(--line)] p-2">
            <ResponsiveContainer width="100%" height="100%">
              {a.chart.type === "line" ? (
                <LineChart data={a.rows} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey={a.chart.x} tickFormatter={(v) => shortMonth(String(v))} tickLine={false} axisLine={false} />
                  <YAxis tickFormatter={axisShort} tickLine={false} axisLine={false} width={48} />
                  <Tooltip content={<ChartTooltip format={(v) => formatCell(v, yCol.format)} />} />
                  <Line dataKey={a.chart.y} name={yCol.label} stroke="#29b5e8" strokeWidth={2.4} dot={{ r: 3 }} />
                </LineChart>
              ) : (
                <BarChart data={a.rows} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey={a.chart.x} tickLine={false} axisLine={false} interval={0} tick={{ fontSize: 10 }} tickFormatter={(v) => (String(v).length > 9 ? String(v).slice(0, 9) + "…" : String(v))} />
                  <YAxis tickFormatter={axisShort} tickLine={false} axisLine={false} width={48} />
                  <Tooltip content={<ChartTooltip format={(v) => formatCell(v, yCol.format)} />} cursor={{ fill: "color-mix(in srgb, var(--brand) 8%, transparent)" }} />
                  <Bar dataKey={a.chart.y} name={yCol.label} fill="#29b5e8" radius={[5, 5, 0, 0]} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        )}
        <div className="tbl-wrap max-h-[340px]">
          <table className="tbl">
            <thead><tr>{a.columns.map((c) => <th key={c.key} className={c.format === "text" ? "l" : ""}>{c.label}</th>)}</tr></thead>
            <tbody>{a.rows.map((r, i) => <tr key={i}>{a.columns.map((c) => <td key={c.key} className={cn(c.format === "text" && "l", c.key === a.columns[0].key && "font-semibold")}>{formatCell(r[c.key], c.format)}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <div className="rounded-xl border border-[var(--line)]">
          <button onClick={() => setShowSql((s) => !s)} className="flex w-full items-center gap-2 px-3 py-2.5 text-[12.5px] font-semibold text-[var(--ink-2)]">
            <Code2 size={14} />生成された SQL（Live モードで実行される例）<ChevronDown size={14} className={cn("ml-auto transition", showSql && "rotate-180")} />
          </button>
          {showSql && <pre className="overflow-x-auto border-t border-[var(--line)] bg-[#0b1f30] px-4 py-3 text-[12px] leading-relaxed text-sky-100"><code>{a.sql}</code></pre>}
        </div>
      </div>
    </div>
  );
}
