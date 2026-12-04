"use client";

import { useRouter } from "next/navigation";
import { Check, ChevronRight, RotateCcw, Save, Search, Trash2, Undo2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Page } from "@/components/page";
import { PageHeader } from "@/components/ui";
import { describe } from "@/components/condition-bar";
import { useApp } from "@/components/app-context";
import { AREAS, FORMATS, type Engine } from "@/lib/sample-engine";
import { DATA_MAX, DATA_MIN, DEFAULT_CONDITIONS, PRESETS, loadSaved, storeSaved, type SavedCondition } from "@/lib/conditions";
import type { Conditions } from "@/lib/types";
import { jp, num } from "@/lib/format";
import { cn } from "@/lib/utils";

const STEPS = [
  { id: "period", label: "期間", desc: "基準期間と比較期間" },
  { id: "store", label: "店舗", desc: "エリア・業態・店舗" },
  { id: "product", label: "商品", desc: "部門から小分類まで" },
  { id: "member", label: "顧客", desc: "性別・年代・ランク" },
  { id: "confirm", label: "確認・保存", desc: "条件を保存して分析" },
] as const;
type StepId = typeof STEPS[number]["id"];

export default function ConditionsPage() {
  const { engine, conditions, setConditions } = useApp();
  const router = useRouter();
  const [draft, setDraft] = useState<Conditions>(conditions);
  const [step, setStep] = useState<StepId>("period");
  useEffect(() => setDraft(conditions), [conditions]);
  const patch = (p: Partial<Conditions>) => setDraft((d) => ({ ...d, ...p }));
  const apply = () => { setConditions(draft); router.push("/analysis/abc"); };
  const d = describe(draft, engine);
  const done: Record<StepId, boolean> = {
    period: true,
    store: draft.stores.length + draft.areas.length + draft.formats.length > 0,
    product: draft.depts.length + draft.majors.length + draft.middles.length + draft.minors.length > 0,
    member: draft.member.enabled,
    confirm: false,
  };
  return (
    <Page title="分析条件" subtitle="期間・店舗・商品・顧客を決めると、すべての分析画面に反映されます">
      <PageHeader eyebrow="STEP BY STEP" title="分析条件を設定する" desc="条件はブラウザに保存され、ABC・顧客属性・トレンド・バスケット・ブランドの各画面で共通に使われます。"
        right={<>
          <button className="btn btn-ghost" onClick={() => setDraft(DEFAULT_CONDITIONS)}><RotateCcw size={15} />初期値に戻す</button>
          <button className="btn btn-primary" onClick={apply}>この条件で分析する<ChevronRight size={16} /></button>
        </>} />
      <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
        <ol className="card rise h-fit p-2">
          {STEPS.map((s, i) => {
            const on = s.id === step;
            return (
              <li key={s.id}>
                <button onClick={() => setStep(s.id)} className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition", on ? "bg-[color-mix(in_srgb,var(--brand)_12%,transparent)]" : "hover:bg-[var(--surface-2)]")}>
                  <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-bold",
                    on ? "bg-[var(--navy)] text-white" : done[s.id] ? "bg-[color-mix(in_srgb,var(--good)_18%,transparent)] text-[var(--good)]" : "bg-[var(--surface-2)] text-[var(--muted)]")}>
                    {done[s.id] && !on ? <Check size={15} /> : i + 1}
                  </span>
                  <span><span className="block text-[13.5px] font-bold">{s.label}</span><span className="block text-[11.5px] text-[var(--muted)]">{s.desc}</span></span>
                </button>
              </li>
            );
          })}
        </ol>
        <div className="space-y-5">
          <div className="card rise card-pad min-h-[460px]">
            {step === "period" && <PeriodStep draft={draft} patch={patch} />}
            {step === "store" && engine && <StoreStep draft={draft} patch={patch} engine={engine} />}
            {step === "product" && engine && <ProductStep draft={draft} patch={patch} engine={engine} />}
            {step === "member" && engine && <MemberStep draft={draft} patch={patch} engine={engine} />}
            {step === "confirm" && <ConfirmStep draft={draft} setDraft={setDraft} onApply={apply} engine={engine} />}
          </div>
          <div className="card rise flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3 text-[12.5px]">
            <span><b className="text-[var(--muted)]">期間</b>　{d.period}{d.compare && <span className="text-[var(--muted)]">（比較 {d.compare}）</span>}</span>
            <span><b className="text-[var(--muted)]">店舗</b>　{d.store}</span>
            <span><b className="text-[var(--muted)]">商品</b>　{d.product}</span>
            <span><b className="text-[var(--muted)]">顧客</b>　{d.member}</span>
            <div className="ml-auto flex gap-2">
              {step !== "period" && <button className="btn btn-sm btn-ghost" onClick={() => setStep(STEPS[STEPS.findIndex((s) => s.id === step) - 1].id)}>戻る</button>}
              {step !== "confirm" && <button className="btn btn-sm btn-primary" onClick={() => setStep(STEPS[STEPS.findIndex((s) => s.id === step) + 1].id)}>次へ</button>}
            </div>
          </div>
        </div>
      </div>
    </Page>
  );
}

function StepTitle({ title, desc }: { title: string; desc: string }) {
  return <div className="mb-5"><div className="text-[17px] font-bold">{title}</div><p className="mt-0.5 text-[13px] text-[var(--muted)]">{desc}</p></div>;
}

function PeriodStep({ draft, patch }: { draft: Conditions; patch: (p: Partial<Conditions>) => void }) {
  return (
    <div>
      <StepTitle title="期間" desc={`データは ${DATA_MIN.replaceAll("-", "/")} 〜 ${DATA_MAX.replaceAll("-", "/")} の2年分です。比較期間を設定すると前期比が表示されます。`} />
      <div className="mb-6 flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button key={p.name} className="chip hover:border-[var(--brand)]" onClick={() => patch(p.conditions)}>{p.name}</button>
        ))}
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <fieldset className="rounded-2xl border border-[var(--line)] p-4">
          <legend className="px-1 text-[12px] font-bold text-[var(--navy)] dark:text-[var(--brand-ink)]">基準期間</legend>
          <div className="flex items-center gap-2">
            <input type="date" className="input" min={DATA_MIN} max={DATA_MAX} value={draft.baseStart} onChange={(e) => patch({ baseStart: e.target.value })} />
            <span className="text-[var(--muted)]">〜</span>
            <input type="date" className="input" min={DATA_MIN} max={DATA_MAX} value={draft.baseEnd} onChange={(e) => patch({ baseEnd: e.target.value })} />
          </div>
        </fieldset>
        <fieldset className={cn("rounded-2xl border p-4", draft.compareEnabled ? "border-[var(--line)]" : "border-dashed border-[var(--line-2)]")}>
          <legend className="flex items-center gap-2 px-1 text-[12px] font-bold text-[var(--ink-2)]">
            <label className="flex cursor-pointer items-center gap-2">
              <input type="checkbox" className="h-4 w-4 accent-[#11567f]" checked={draft.compareEnabled} onChange={(e) => patch({ compareEnabled: e.target.checked })} />比較期間
            </label>
          </legend>
          <div className={cn("flex items-center gap-2", !draft.compareEnabled && "pointer-events-none opacity-40")}>
            <input type="date" className="input" min={DATA_MIN} max={DATA_MAX} value={draft.compareStart} onChange={(e) => patch({ compareStart: e.target.value })} />
            <span className="text-[var(--muted)]">〜</span>
            <input type="date" className="input" min={DATA_MIN} max={DATA_MAX} value={draft.compareEnd} onChange={(e) => patch({ compareEnd: e.target.value })} />
          </div>
        </fieldset>
      </div>
      <PeriodRibbon draft={draft} />
    </div>
  );
}

function PeriodRibbon({ draft }: { draft: Conditions }) {
  const start = Date.parse(DATA_MIN); const end = Date.parse(DATA_MAX);
  const pos = (d: string) => ((Date.parse(d) - start) / (end - start)) * 100;
  const months = Array.from({ length: 24 }, (_, i) => { const dt = new Date(Date.UTC(2024, 10 + i, 1)); return dt.toISOString().slice(0, 7); });
  return (
    <div className="mt-8">
      <div className="mb-2 text-[12px] font-semibold text-[var(--muted)]">対象期間（2年分）</div>
      <div className="relative h-14 rounded-xl bg-[var(--surface-2)]">
        {draft.compareEnabled && <div className="absolute top-2 h-4 rounded-md bg-amber-400/70" style={{ left: `${pos(draft.compareStart)}%`, width: `${Math.max(1, pos(draft.compareEnd) - pos(draft.compareStart))}%` }} />}
        <div className="absolute top-7 h-4 rounded-md bg-[var(--brand)]" style={{ left: `${pos(draft.baseStart)}%`, width: `${Math.max(1, pos(draft.baseEnd) - pos(draft.baseStart))}%` }} />
      </div>
      <div className="mt-1 grid grid-cols-24 text-[10px] text-[var(--muted)]" style={{ gridTemplateColumns: "repeat(24, minmax(0,1fr))" }}>
        {months.map((m, i) => <span key={m} className="text-center">{i % 3 === 0 ? `${m.slice(2, 4)}/${m.slice(5)}` : ""}</span>)}
      </div>
      <div className="mt-2 flex gap-4 text-[11.5px] text-[var(--muted)]"><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-[var(--brand)]" />基準期間</span><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-amber-400" />比較期間</span></div>
    </div>
  );
}

function toggle(list: string[], v: string) { return list.includes(v) ? list.filter((x) => x !== v) : [...list, v]; }

function StoreStep({ draft, patch, engine }: { draft: Conditions; patch: (p: Partial<Conditions>) => void; engine: Engine }) {
  const [q, setQ] = useState("");
  const stores = engine.m.stores.filter((s) => (!draft.areas.length || draft.areas.includes(s.area)) && (!draft.formats.length || draft.formats.includes(s.format)) && (!q || s.name.includes(q) || s.pref.includes(q)));
  return (
    <div>
      <StepTitle title="店舗" desc="エリアと業態で絞り込み、必要なら個別の店舗を選びます。何も選ばなければ全店舗が対象です。" />
      <div className="mb-4 grid gap-4 md:grid-cols-2">
        <div><div className="mb-2 text-[12px] font-bold text-[var(--muted)]">エリア</div><div className="flex flex-wrap gap-2">{AREAS.map((a) => <button key={a} className={cn("chip", draft.areas.includes(a) && "chip-on")} onClick={() => patch({ areas: toggle(draft.areas, a), stores: [] })}>{a}</button>)}</div></div>
        <div><div className="mb-2 text-[12px] font-bold text-[var(--muted)]">業態</div><div className="flex flex-wrap gap-2">{FORMATS.map((f) => <button key={f} className={cn("chip", draft.formats.includes(f) && "chip-on")} onClick={() => patch({ formats: toggle(draft.formats, f), stores: [] })}>{f}</button>)}</div></div>
      </div>
      <div className="mb-3 flex items-center gap-2">
        <div className="relative flex-1"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" /><input className="input pl-9" placeholder="店舗名・都道府県で検索" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <button className="btn btn-sm btn-ghost" onClick={() => patch({ stores: stores.map((s) => s.code) })}>表示中を全選択</button>
        <button className="btn btn-sm btn-ghost" onClick={() => patch({ stores: [] })}>選択解除</button>
      </div>
      <div className="grid max-h-[330px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-3">
        {stores.map((s) => {
          const on = draft.stores.includes(s.code);
          return (
            <button key={s.code} onClick={() => patch({ stores: toggle(draft.stores, s.code) })} className={cn("flex items-start gap-3 rounded-xl border p-3 text-left transition", on ? "border-[var(--brand)] bg-[color-mix(in_srgb,var(--brand)_8%,transparent)]" : "border-[var(--line)] hover:border-[var(--line-2)]")}>
              <span className={cn("mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border", on ? "border-[var(--navy)] bg-[var(--navy)] text-white" : "border-[var(--line-2)]")}>{on && <Check size={11} />}</span>
              <span className="min-w-0"><span className="block truncate text-[13px] font-semibold">{s.name.replace("はれのひマート ", "")}</span><span className="block text-[11.5px] text-[var(--muted)]">{s.pref} · {s.format} · {s.sizeTsubo}坪 · {s.opened}年開店</span></span>
            </button>
          );
        })}
      </div>
      <div className="mt-3 text-[12px] text-[var(--muted)]">{draft.stores.length ? `${draft.stores.length}店舗を選択中` : `個別の店舗は未選択（${stores.length}店舗が対象）`}</div>
    </div>
  );
}

function ProductStep({ draft, patch, engine }: { draft: Conditions; patch: (p: Partial<Conditions>) => void; engine: Engine }) {
  const m = engine.m;
  const [q, setQ] = useState("");
  const count = useMemo(() => engine.itemCount(draft), [engine, draft]);
  const majorsOf = (d: number) => m.majors.map((x, i) => ({ ...x, i })).filter((x) => x.dept === d);
  const middlesOf = (mj: number) => m.middles.map((x, i) => ({ ...x, i })).filter((x) => x.major === mj);
  const minorsOf = (md: number) => m.minors.map((x, i) => ({ ...x, i })).filter((x) => x.middle === md);
  const hit = (name: string) => !q || name.includes(q);
  return (
    <div>
      <StepTitle title="商品" desc="部門・大分類・中分類・小分類のどの階層でも選べます。上位を選ぶと配下がすべて対象になります。" />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]" /><input className="input pl-9" placeholder="カテゴリ名で検索（例：ヨーグルト）" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <button className="btn btn-sm btn-ghost" onClick={() => patch({ depts: [], majors: [], middles: [], minors: [] })}>選択解除</button>
        <div className="flex items-center gap-2 rounded-xl bg-[var(--surface-2)] px-3 py-1.5 text-[12px]">
          <span className="text-[var(--muted)]">対象SKU</span><b className="num">{num(count.count)}</b><span className="text-[var(--muted)]">/ {num(count.total)}</span>
          <span className="relative h-1.5 w-24 overflow-hidden rounded-full bg-[var(--line)]"><span className="absolute inset-y-0 left-0 rounded-full bg-[var(--brand)]" style={{ width: `${(count.count / count.total) * 100}%` }} /></span>
        </div>
      </div>
      <div className="max-h-[400px] space-y-2 overflow-y-auto pr-1">
        {m.depts.map((dpt, di) => {
          const majors = majorsOf(di);
          const visible = hit(dpt.name) || majors.some((mj) => hit(mj.name) || middlesOf(mj.i).some((md) => hit(md.name) || minorsOf(md.i).some((mi) => hit(mi.name))));
          if (!visible) return null;
          return (
            <details key={dpt.code} open={!!q || draft.depts.includes(dpt.code) || majors.some((mj) => draft.majors.includes(mj.code))} className="group rounded-xl border border-[var(--line)] open:bg-[var(--surface-2)]/50">
              <summary className="flex cursor-pointer list-none items-center gap-3 px-3 py-2.5">
                <ChevronRight size={15} className="text-[var(--muted)] transition group-open:rotate-90" />
                <CheckBox on={draft.depts.includes(dpt.code)} onClick={() => patch({ depts: toggle(draft.depts, dpt.code) })} />
                <span className="text-[13.5px] font-bold">{dpt.name}</span>
                <span className="text-[11.5px] text-[var(--muted)]">{majors.length}大分類</span>
              </summary>
              <div className="space-y-3 px-10 pb-3">
                {majors.map((mj) => (
                  <div key={mj.code}>
                    <div className="mb-1.5 flex items-center gap-2"><CheckBox on={draft.majors.includes(mj.code)} onClick={() => patch({ majors: toggle(draft.majors, mj.code) })} /><span className="text-[13px] font-semibold">{mj.name}</span></div>
                    <div className="flex flex-wrap gap-1.5 pl-6">
                      {middlesOf(mj.i).flatMap((md) => minorsOf(md.i).filter((mi) => hit(mi.name) || hit(md.name) || hit(mj.name) || hit(dpt.name)).map((mi) => (
                        <button key={mi.code} className={cn("chip", draft.minors.includes(mi.code) && "chip-on")} onClick={() => patch({ minors: toggle(draft.minors, mi.code) })}>
                          <span className="text-[10.5px] text-[var(--muted)]">{md.name}</span>{mi.name}
                        </button>
                      )))}
                    </div>
                  </div>
                ))}
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}

function CheckBox({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <span role="checkbox" aria-checked={on} tabIndex={0} onClick={(e) => { e.preventDefault(); e.stopPropagation(); onClick(); }} onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); onClick(); } }}
      className={cn("grid h-[18px] w-[18px] shrink-0 cursor-pointer place-items-center rounded-[5px] border transition", on ? "border-[var(--navy)] bg-[var(--navy)] text-white" : "border-[var(--line-2)] bg-[var(--surface)]")}>
      {on && <Check size={12} />}
    </span>
  );
}

function MemberStep({ draft, patch, engine }: { draft: Conditions; patch: (p: Partial<Conditions>) => void; engine: Engine }) {
  const mem = draft.member;
  const setMem = (p: Partial<Conditions["member"]>) => patch({ member: { ...mem, ...p } });
  const count = useMemo(() => engine.memberCount({ ...mem, enabled: true }), [engine, mem]);
  const Group = ({ label, values, key2 }: { label: string; values: string[]; key2: "genders" | "ages" | "ranks" }) => (
    <div>
      <div className="mb-2 text-[12px] font-bold text-[var(--muted)]">{label}</div>
      <div className="flex flex-wrap gap-2">{values.map((v) => <button key={v} disabled={!mem.enabled} className={cn("chip disabled:opacity-40", mem[key2].includes(v) && "chip-on")} onClick={() => setMem({ [key2]: toggle(mem[key2], v) })}>{v}</button>)}</div>
    </div>
  );
  return (
    <div>
      <StepTitle title="顧客" desc="会員の属性で絞り込みます。条件を有効にすると、会員のレシートだけが集計対象になります。" />
      <label className="mb-5 flex w-fit cursor-pointer items-center gap-3 rounded-xl border border-[var(--line)] px-4 py-3">
        <span className={cn("relative h-6 w-11 rounded-full transition", mem.enabled ? "bg-[var(--navy)]" : "bg-[var(--line-2)]")}>
          <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition", mem.enabled ? "left-[22px]" : "left-0.5")} />
        </span>
        <input type="checkbox" className="sr-only" checked={mem.enabled} onChange={(e) => setMem({ enabled: e.target.checked })} />
        <span className="text-[13.5px] font-semibold">{mem.enabled ? "顧客条件を設定中" : "条件なし（会員・非会員すべて）"}</span>
      </label>
      <div className={cn("grid gap-5 md:grid-cols-2", !mem.enabled && "opacity-50")}>
        <Group label="性別" values={engine.m.dims.genders} key2="genders" />
        <Group label="会員ランク（直近1年の購入額で判定）" values={engine.m.dims.ranks} key2="ranks" />
        <div className="md:col-span-2"><Group label="年代" values={engine.m.dims.ages} key2="ages" /></div>
      </div>
      <div className="mt-6 rounded-2xl bg-[var(--surface-2)] p-4">
        <div className="flex items-baseline justify-between text-[12.5px]"><span className="font-semibold text-[var(--muted)]">対象会員数</span><span><b className="num text-[20px]">{jp(count.count)}</b><span className="text-[var(--muted)]"> / {jp(count.total)} 人</span></span></div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--line)]"><div className="h-full rounded-full bg-gradient-to-r from-[#29b5e8] to-[#11567f]" style={{ width: `${(count.count / count.total) * 100}%` }} /></div>
      </div>
    </div>
  );
}

function ConfirmStep({ draft, setDraft, onApply, engine }: { draft: Conditions; setDraft: (c: Conditions) => void; onApply: () => void; engine?: Engine }) {
  const [name, setName] = useState("");
  const [saved, setSaved] = useState<SavedCondition[]>([]);
  useEffect(() => setSaved(loadSaved()), []);
  const d = describe(draft, engine);
  const save = () => {
    if (!name.trim()) return;
    const next = [{ id: `c_${Date.now()}`, name: name.trim(), conditions: draft, savedAt: new Date().toISOString() }, ...saved].slice(0, 12);
    setSaved(next); storeSaved(next); setName("");
  };
  const remove = (id: string) => { const next = saved.filter((s) => s.id !== id); setSaved(next); storeSaved(next); };
  return (
    <div>
      <StepTitle title="確認・保存" desc="よく使う条件に名前を付けて保存できます（このブラウザ内に保存）。" />
      <dl className="mb-6 grid gap-3 sm:grid-cols-2">
        {[["基準期間", d.period], ["比較期間", d.compare ?? "なし"], ["店舗", d.store], ["商品", d.product], ["顧客", d.member]].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-[var(--line)] px-4 py-3"><dt className="text-[11.5px] font-bold text-[var(--muted)]">{k}</dt><dd className="mt-0.5 text-[13.5px] font-semibold">{v}</dd></div>
        ))}
      </dl>
      <div className="mb-6 flex gap-2">
        <input className="input" placeholder="条件名（例：関東 食品スーパー 夏の日配）" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} />
        <button className="btn btn-ghost" onClick={save}><Save size={15} />保存</button>
        <button className="btn btn-primary" onClick={onApply}>分析する<ChevronRight size={16} /></button>
      </div>
      <div className="text-[12px] font-bold text-[var(--muted)]">保存済みの条件</div>
      {saved.length === 0 ? <p className="mt-2 text-[13px] text-[var(--muted)]">まだありません。</p> : (
        <ul className="mt-2 divide-y divide-[var(--line)] rounded-xl border border-[var(--line)]">
          {saved.map((s) => (
            <li key={s.id} className="flex items-center gap-3 px-4 py-2.5">
              <div className="min-w-0 flex-1"><div className="truncate text-[13.5px] font-semibold">{s.name}</div><div className="text-[11.5px] text-[var(--muted)]">{s.conditions.baseStart} 〜 {s.conditions.baseEnd}</div></div>
              <button className="btn btn-sm btn-ghost" onClick={() => setDraft(s.conditions)}><Undo2 size={14} />読み込む</button>
              <button className="grid h-8 w-8 place-items-center rounded-lg text-[var(--muted)] hover:bg-[var(--surface-2)]" aria-label="削除" onClick={() => remove(s.id)}><Trash2 size={14} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
