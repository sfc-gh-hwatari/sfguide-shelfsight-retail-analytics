"use client";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { useId, type ReactNode } from "react";
import { Area, AreaChart, ResponsiveContainer, YAxis } from "recharts";
import { cn } from "@/lib/utils";
import { signed } from "@/lib/format";

export function Card({ children, className, id }: { children: ReactNode; className?: string; id?: string }) {
  return <section id={id} className={cn("card rise", className)}>{children}</section>;
}

export function CardHead({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div><div className="card-title">{title}</div>{sub && <div className="card-sub">{sub}</div>}</div>
      {right}
    </div>
  );
}

export function Delta({ cur, prev, invert = false, label = "前期比" }: { cur: number; prev: number | null | undefined; invert?: boolean; label?: string }) {
  if (prev === null || prev === undefined || !prev) return <span className="text-[11.5px] text-[var(--muted)]">比較なし</span>;
  const d = cur / prev - 1;
  const good = invert ? d < 0 : d > 0;
  const flat = Math.abs(d) < 0.0005;
  const Icon = flat ? Minus : d > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-[11.5px] font-semibold", flat ? "text-[var(--muted)]" : good ? "up" : "down")}>
      <Icon size={13} />{signed(d)}<span className="ml-1 font-normal text-[var(--muted)]">{label}</span>
    </span>
  );
}

export function Kpi({ label, value, unit, cur, prev, deltaLabel, spark, color = "#29b5e8", icon, hint }: {
  label: string; value: string; unit?: string; cur?: number; prev?: number | null; deltaLabel?: string;
  spark?: number[]; color?: string; icon?: ReactNode; hint?: string;
}) {
  const gid = `sp${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <div className="card rise relative overflow-hidden p-4">
      <div className="flex items-center gap-2 text-[12px] font-semibold text-[var(--ink-2)]">
        {icon && <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg" style={{ background: `color-mix(in srgb, ${color} 14%, transparent)`, color }}>{icon}</span>}
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-2.5 flex items-baseline gap-1">
        <span className="num text-[24px] font-bold tracking-tight text-[var(--ink)]">{value}</span>
        {unit && <span className="text-[12px] text-[var(--muted)]">{unit}</span>}
      </div>
      <div className="mt-1 min-h-[18px]">
        {cur !== undefined ? <Delta cur={cur} prev={prev} label={deltaLabel} /> : hint ? <span className="text-[11.5px] text-[var(--muted)]">{hint}</span> : null}
      </div>
      {spark && spark.length > 1 && (
        <div className="pointer-events-none -mx-4 -mb-4 mt-2 h-10">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={spark.map((v, i) => ({ i, v }))} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={color} stopOpacity={0} />
                </linearGradient>
              </defs>
              <YAxis hide domain={["dataMin", "dataMax"]} />
              <Area type="monotone" dataKey="v" stroke={color} strokeWidth={1.6} fill={`url(#${gid})`} isAnimationActive={false} baseValue="dataMin" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {label && <span className="text-[11.5px] font-semibold text-[var(--muted)]">{label}</span>}
      <div className="seg" role="group" aria-label={label}>
        {options.map((o) => <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>{o.label}</button>)}
      </div>
    </div>
  );
}

export function PageHeader({ eyebrow, title, desc, right }: { eyebrow?: string; title: string; desc?: string; right?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <div className="eyebrow mb-1.5">{eyebrow}</div>}
        <h1 className="text-[24px] font-bold tracking-tight text-[var(--ink)] sm:text-[27px]">{title}</h1>
        {desc && <p className="mt-1 max-w-3xl text-[13.5px] leading-relaxed text-[var(--ink-2)]">{desc}</p>}
      </div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skel", className)} />;
}

export function Loading({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[118px]" />)}</div>
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="h-[280px]" />)}
    </div>
  );
}

export function Empty({ title, desc, action }: { title: string; desc?: string; action?: ReactNode }) {
  return (
    <div className="grid place-items-center rounded-2xl border border-dashed border-[var(--line-2)] px-6 py-14 text-center">
      <div className="text-[15px] font-bold">{title}</div>
      {desc && <p className="mt-1 max-w-md text-[13px] text-[var(--muted)]">{desc}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorBox({ message }: { message: string }) {
  return <div className="rounded-xl border border-rose-300/60 bg-rose-50 px-4 py-3 text-[13px] text-rose-700 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-300">データを読み込めませんでした：{message}</div>;
}

export function ChartTooltip({ active, payload, label, format, labelFormat }: {
  active?: boolean; payload?: { name?: string; value?: number; color?: string; dataKey?: string; payload?: Record<string, unknown> }[]; label?: string | number;
  format?: (v: number, key?: string) => string; labelFormat?: (l: string) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-[160px] rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-[12px] shadow-xl">
      {label !== undefined && <div className="mb-1 font-semibold text-[var(--ink)]">{labelFormat ? labelFormat(String(label)) : label}</div>}
      {payload.map((p, i) => (
        <div key={i} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[var(--ink-2)]"><span className="h-2 w-2 rounded-full" style={{ background: p.color }} />{p.name}</span>
          <span className="num font-semibold text-[var(--ink)]">{format ? format(Number(p.value), p.dataKey) : p.value}</span>
        </div>
      ))}
    </div>
  );
}

export function downloadCsv(filename: string, header: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const csv = "\ufeff" + [header, ...rows].map((r) => r.map(esc).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
