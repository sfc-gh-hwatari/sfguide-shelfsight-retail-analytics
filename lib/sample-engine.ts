// In-browser query engine for sample mode. Loads the synthetic data set from
// public/data and answers every screen's question by scanning the receipts.
// Additive results are multiplied by meta.weight so they read like the full chain.
import type {
  AbcResult, AbcRow, AbcSummary, AbcTab, AbcUnit, AttributeResult, BasketResult, Conditions,
  Finding, Granularity, Masters, Metric, OverviewData, ProfileResult, ProfileSlice, SwitchingResult,
  TrendAxis, TrendMetric, TrendResult,
} from "./types";
import { BASE_PATH } from "./hosted";

export interface Tx {
  rDay: Uint16Array; rStore: Uint8Array; rMember: Uint16Array; rHour: Uint8Array; rStart: Uint32Array;
  lItem: Uint16Array; lQty: Uint8Array; lAmount: Uint16Array;
}

export class Engine {
  readonly m: Masters;
  readonly tx: Tx;
  readonly W: number;
  readonly itemMinor: Uint16Array;
  readonly minorMiddle: Uint16Array;
  readonly middleMajor: Uint16Array;
  readonly majorDept: Uint16Array;
  readonly startMs: number;
  readonly dayMonth: string[];
  readonly dayWeek: string[];
  readonly dayLabel: string[];

  constructor(m: Masters, buf: ArrayBuffer) {
    this.m = m;
    const { receipts: N, lines: L, layout } = m.meta;
    this.tx = {
      rDay: new Uint16Array(buf, layout[0], N), rStore: new Uint8Array(buf, layout[1], N),
      rMember: new Uint16Array(buf, layout[2], N), rHour: new Uint8Array(buf, layout[3], N),
      rStart: new Uint32Array(buf, layout[4], N + 1), lItem: new Uint16Array(buf, layout[5], L),
      lQty: new Uint8Array(buf, layout[6], L), lAmount: new Uint16Array(buf, layout[7], L),
    };
    this.W = m.meta.weight;
    this.itemMinor = Uint16Array.from(m.items.map((i) => i.minor));
    this.minorMiddle = Uint16Array.from(m.minors.map((x) => x.middle));
    this.middleMajor = Uint16Array.from(m.middles.map((x) => x.major));
    this.majorDept = Uint16Array.from(m.majors.map((x) => x.dept));
    this.startMs = Date.parse(`${m.meta.start}T00:00:00Z`);
    this.dayMonth = []; this.dayWeek = []; this.dayLabel = [];
    for (let d = 0; d < m.meta.days; d++) {
      const dt = new Date(this.startMs + d * 86400000);
      const iso = dt.toISOString().slice(0, 10);
      this.dayLabel.push(iso);
      this.dayMonth.push(iso.slice(0, 7));
      this.dayWeek.push(isoWeek(dt));
    }
  }

  // ---------- helpers ----------
  dayOf(date: string): number {
    const d = Math.round((Date.parse(`${date}T00:00:00Z`) - this.startMs) / 86400000);
    return Math.max(0, Math.min(this.m.meta.days - 1, d));
  }
  get firstDate() { return this.dayLabel[0]; }
  get lastDate() { return this.dayLabel[this.dayLabel.length - 1]; }

  /** Receipt index range [lo, hi) for days [from, to] (receipts are stored in day order). */
  range(from: number, to: number): [number, number] {
    const { rDay } = this.tx;
    const lower = (v: number) => { let lo = 0, hi = rDay.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (rDay[mid] < v) lo = mid + 1; else hi = mid; } return lo; };
    return [lower(from), lower(to + 1)];
  }

  storeMask(c: Pick<Conditions, "stores" | "formats" | "areas">): Uint8Array {
    const mask = new Uint8Array(this.m.stores.length);
    this.m.stores.forEach((s, i) => {
      mask[i] = (!c.stores.length || c.stores.includes(s.code)) && (!c.formats.length || c.formats.includes(s.format)) && (!c.areas.length || c.areas.includes(s.area)) ? 1 : 0;
    });
    return mask;
  }

  itemMask(c: Pick<Conditions, "depts" | "majors" | "middles" | "minors">): Uint8Array {
    const { m } = this;
    const mask = new Uint8Array(m.items.length);
    const sets = {
      d: new Set(c.depts), mj: new Set(c.majors), md: new Set(c.middles), mi: new Set(c.minors),
    };
    for (let i = 0; i < m.items.length; i++) {
      const mi = this.itemMinor[i]; const md = this.minorMiddle[mi]; const mj = this.middleMajor[md]; const d = this.majorDept[mj];
      mask[i] = (!sets.d.size || sets.d.has(m.depts[d].code)) && (!sets.mj.size || sets.mj.has(m.majors[mj].code))
        && (!sets.md.size || sets.md.has(m.middles[md].code)) && (!sets.mi.size || sets.mi.has(m.minors[mi].code)) ? 1 : 0;
    }
    return mask;
  }

  /** 1 = receipt from this member passes; index 0 = non-member. */
  memberMask(c: Conditions["member"]): Uint8Array {
    const { members, dims } = this.m;
    const n = members.gender.length;
    const mask = new Uint8Array(n + 1);
    mask[0] = c.enabled ? 0 : 1;
    for (let i = 0; i < n; i++) {
      if (!c.enabled) { mask[i + 1] = 1; continue; }
      const g = dims.genders[members.gender[i]]; const a = dims.ages[members.age[i]]; const r = dims.ranks[members.rank[i]];
      mask[i + 1] = (!c.genders.length || c.genders.includes(g)) && (!c.ages.length || c.ages.includes(a)) && (!c.ranks.length || c.ranks.includes(r)) ? 1 : 0;
    }
    return mask;
  }

  categoryPath(itemIdx: number): { dept: number; major: number; middle: number; minor: number } {
    const minor = this.itemMinor[itemIdx]; const middle = this.minorMiddle[minor]; const major = this.middleMajor[middle];
    return { dept: this.majorDept[major], major, middle, minor };
  }

  // ---------- counts for the conditions wizard ----------
  memberCount(c: Conditions["member"]): { count: number; total: number } {
    const mask = this.memberMask(c);
    let n = 0; for (let i = 1; i < mask.length; i++) n += mask[i];
    return { count: n * this.W, total: (mask.length - 1) * this.W };
  }
  itemCount(c: Conditions): { count: number; total: number } {
    const mask = this.itemMask(c);
    let n = 0; for (const v of mask) n += v;
    return { count: n, total: mask.length };
  }

  // ---------- overview ----------
  overview(): OverviewData {
    const { m, tx, W } = this;
    const months = unique(this.dayMonth);
    const last = months[months.length - 1]; const prev = months[months.length - 2];
    const agg = new Map<string, { sales: number; receipts: number; qty: number; memberR: number; pb: number }>();
    for (const mo of months) agg.set(mo, { sales: 0, receipts: 0, qty: 0, memberR: 0, pb: 0 });
    const deptSales = new Float64Array(m.depts.length);
    for (let r = 0; r < tx.rDay.length; r++) {
      const mo = this.dayMonth[tx.rDay[r]]; const a = agg.get(mo)!;
      a.receipts++; if (tx.rMember[r]) a.memberR++;
      for (let l = tx.rStart[r]; l < tx.rStart[r + 1]; l++) {
        const it = tx.lItem[l]; const amt = tx.lAmount[l];
        a.sales += amt; a.qty += tx.lQty[l]; if (m.items[it].pb) a.pb += amt;
        if (mo === last) deptSales[this.categoryPath(it).dept] += amt;
      }
    }
    const val = (mo: string) => {
      const a = agg.get(mo)!;
      return { sales: a.sales * W, receipts: a.receipts * W, avgSpend: a.sales / a.receipts, items: a.qty * W, memberShare: a.memberR / a.receipts, pbShare: a.pb / a.sales };
    };
    const cur = val(last); const pv = val(prev);
    const k = (key: keyof typeof cur) => ({ cur: cur[key], prev: pv[key] });
    const trend = months.map((mo, i) => ({ month: mo, sales: agg.get(mo)!.sales * W, lastYear: i >= 12 ? agg.get(months[i - 12])!.sales * W : null }));
    const spark = months.slice(-12).map((mo) => ({ month: mo, ...val(mo) }));
    const depts = m.depts.map((d, i) => ({ name: d.name, sales: deptSales[i] * W })).sort((a, b) => b.sales - a.sales);
    return {
      month: last, prevMonth: prev,
      kpis: { sales: k("sales"), receipts: k("receipts"), avgSpend: k("avgSpend"), items: k("items"), memberShare: k("memberShare"), pbShare: k("pbShare") },
      spark, trend, depts, findings: this.findings(),
      totals: { stores: m.stores.length, members: m.members.gender.length * W, items: m.items.length, receipts: tx.rDay.length * W },
    };
  }

  findings(): Finding[] {
    const m = this.m;
    const yogurt = m.minors.findIndex((x) => x.name === "プレーンヨーグルト");
    const share = (from: string, to: string) => {
      const [lo, hi] = this.range(this.dayOf(from), this.dayOf(to)); let pb = 0, all = 0;
      for (let r = lo; r < hi; r++) for (let l = this.tx.rStart[r]; l < this.tx.rStart[r + 1]; l++) {
        const it = this.tx.lItem[l]; if (this.itemMinor[it] !== yogurt) continue; all += this.tx.lAmount[l]; if (m.items[it].pb) pb += this.tx.lAmount[l];
      }
      return all ? pb / all : 0;
    };
    const pbNow = share("2026-05-01", "2026-10-31");
    const lift = this.pairLift("豆腐", "納豆", "2025-11-01", "2026-10-31");
    const comp = this.receiptYoY((s) => s.area === "近畿" && s.format === "小型店", "2026-04-01", "2026-09-30");
    const ice = this.minorSeasonPeak("アイス");
    const deli = this.deliEvening();
    return [
      { id: "pb-yogurt", tag: "ブランド", title: `PB プレーンヨーグルトが金額シェア ${pct(pbNow)}`, detail: "2025年9月の発売から、主に NB「雪の丘」からの切り替えで伸びています。", href: "/brand/switching" },
      { id: "kinki-small", tag: "店舗", title: `近畿の小型店で客数が前年比 ${signedPct(comp)}`, detail: "2026年4月以降、3店とも同じ時期に落ち込んでいます（このサンプルでは近隣への競合出店を想定）。", href: "/analysis/abc" },
      { id: "tofu-natto", tag: "バスケット", title: `豆腐と納豆の同時購入リフト ${lift.toFixed(2)}`, detail: "和日配は一緒に買われやすく、隣接陳列や同時販促の候補です。", href: "/analysis/basket" },
      { id: "deli-evening", tag: "顧客", title: `平日17〜19時の惣菜購入が前年比 ${signedPct(deli)}`, detail: "30〜40代女性の比率が高く、夕方の品揃えと値引きタイミングを見直す余地があります。", href: "/analysis/attributes" },
      { id: "ice-season", tag: "季節", title: `アイスは8月に年間平均の ${ice.toFixed(1)} 倍`, detail: "冷菓と炭酸飲料は夏に大きく伸びます。発注と売場の切り替え時期の検討に使えます。", href: "/analysis/trend" },
    ];
  }

  private pairLift(a: string, b: string, from: string, to: string): number {
    const ia = this.m.minors.findIndex((x) => x.name === a); const ib = this.m.minors.findIndex((x) => x.name === b);
    const [lo, hi] = this.range(this.dayOf(from), this.dayOf(to));
    let na = 0, nb = 0, both = 0;
    for (let r = lo; r < hi; r++) {
      let ha = false, hb = false;
      for (let l = this.tx.rStart[r]; l < this.tx.rStart[r + 1]; l++) { const mi = this.itemMinor[this.tx.lItem[l]]; if (mi === ia) ha = true; else if (mi === ib) hb = true; }
      if (ha) na++; if (hb) nb++; if (ha && hb) both++;
    }
    const n = hi - lo;
    return na && nb ? (both / n) / ((na / n) * (nb / n)) : 0;
  }
  private receiptYoY(pred: (s: Masters["stores"][number]) => boolean, from: string, to: string): number {
    const mask = this.m.stores.map(pred);
    const count = (f: number, t: number) => { const [lo, hi] = this.range(f, t); let n = 0; for (let r = lo; r < hi; r++) if (mask[this.tx.rStore[r]]) n++; return n; };
    const f = this.dayOf(from), t = this.dayOf(to);
    const prev = count(f - 365, t - 365);
    return prev ? count(f, t) / prev - 1 : 0;
  }
  private minorSeasonPeak(name: string): number {
    const mi = this.m.minors.findIndex((x) => x.name === name);
    const byMonth = new Float64Array(12);
    const [lo, hi] = this.range(this.dayOf("2025-11-01"), this.dayOf("2026-10-31"));
    for (let r = lo; r < hi; r++) {
      const mo = Number(this.dayMonth[this.tx.rDay[r]].slice(5)) - 1;
      for (let l = this.tx.rStart[r]; l < this.tx.rStart[r + 1]; l++) if (this.itemMinor[this.tx.lItem[l]] === mi) byMonth[mo] += this.tx.lAmount[l];
    }
    const avg = byMonth.reduce((a, b) => a + b, 0) / 12;
    return avg ? byMonth[7] / avg : 0;
  }
  private deliEvening(): number {
    const deli = this.m.depts.findIndex((d) => d.name === "惣菜");
    const sum = (from: string, to: string) => {
      const [lo, hi] = this.range(this.dayOf(from), this.dayOf(to)); let s = 0;
      for (let r = lo; r < hi; r++) {
        const dow = new Date(this.startMs + this.tx.rDay[r] * 86400000).getUTCDay(); const h = this.tx.rHour[r];
        if (dow < 1 || dow > 5 || h < 17 || h > 19) continue;
        for (let l = this.tx.rStart[r]; l < this.tx.rStart[r + 1]; l++) if (this.categoryPath(this.tx.lItem[l]).dept === deli) s += this.tx.lAmount[l];
      }
      return s;
    };
    const prev = sum("2024-11-01", "2025-10-31");
    return prev ? sum("2025-11-01", "2026-10-31") / prev - 1 : 0;
  }

  // ---------- ABC ----------
  abc(c: Conditions, tab: AbcTab, unit: AbcUnit, metric: Metric): AbcResult {
    const base = this.abcScan(c, this.dayOf(c.baseStart), this.dayOf(c.baseEnd), tab, unit, metric);
    const compare = c.compareEnabled ? this.abcScan(c, this.dayOf(c.compareStart), this.dayOf(c.compareEnd), tab, unit, metric).summary : null;
    return { summary: base.summary, compare, rows: base.rows };
  }

  private keyOf(unit: AbcUnit, item: number, store: number): number {
    const p = this.categoryPath(item);
    switch (unit) {
      case "item": return item; case "minor": return p.minor; case "middle": return p.middle; case "major": return p.major; case "dept": return p.dept;
      case "store": return store;
      case "area": return AREAS.indexOf(this.m.stores[store].area);
      case "format": return FORMATS.indexOf(this.m.stores[store].format);
      case "pref": return PREFS(this.m).indexOf(this.m.stores[store].pref);
    }
  }
  private keyLabel(unit: AbcUnit, k: number): { code: string; name: string; sub?: string } {
    const m = this.m;
    switch (unit) {
      case "item": { const it = m.items[k]; const p = this.categoryPath(k); return { code: it.code, name: it.name, sub: `${m.middles[p.middle].name} / ${it.maker}` }; }
      case "minor": { const x = m.minors[k]; const p = m.middles[x.middle]; return { code: x.code, name: x.name, sub: `${m.majors[p.major].name} / ${p.name}` }; }
      case "middle": { const x = m.middles[k]; return { code: x.code, name: x.name, sub: m.majors[x.major].name }; }
      case "major": { const x = m.majors[k]; return { code: x.code, name: x.name, sub: m.depts[x.dept].name }; }
      case "dept": { const x = m.depts[k]; return { code: x.code, name: x.name }; }
      case "store": { const s = m.stores[k]; return { code: s.code, name: s.name, sub: `${s.area} / ${s.format}` }; }
      case "area": return { code: AREAS[k], name: AREAS[k] };
      case "format": return { code: FORMATS[k], name: FORMATS[k] };
      case "pref": return { code: PREFS(m)[k], name: PREFS(m)[k] };
    }
  }

  private abcScan(c: Conditions, from: number, to: number, _tab: AbcTab, unit: AbcUnit, metric: Metric): { summary: AbcSummary; rows: AbcRow[] } {
    const { tx, W } = this;
    const sMask = this.storeMask(c); const iMask = this.itemMask(c); const mMask = this.memberMask(c.member);
    const size = unit === "item" ? this.m.items.length : unit === "store" ? this.m.stores.length : 400;
    const sales = new Float64Array(size); const qty = new Float64Array(size); const rec = new Float64Array(size); const seen = new Int32Array(size).fill(-1);
    let tSales = 0, tQty = 0, tRec = 0;
    const [lo, hi] = this.range(from, to);
    for (let r = lo; r < hi; r++) {
      const s = tx.rStore[r];
      if (!sMask[s] || !mMask[tx.rMember[r]]) continue;
      let any = false;
      for (let l = tx.rStart[r]; l < tx.rStart[r + 1]; l++) {
        const it = tx.lItem[l]; if (!iMask[it]) continue;
        const k = this.keyOf(unit, it, s);
        sales[k] += tx.lAmount[l]; qty[k] += tx.lQty[l];
        if (seen[k] !== r) { seen[k] = r; rec[k]++; }
        tSales += tx.lAmount[l]; tQty += tx.lQty[l]; any = true;
      }
      if (any) tRec++;
    }
    const keys: number[] = [];
    for (let k = 0; k < size; k++) if (sales[k] > 0) keys.push(k);
    const value = (k: number) => (metric === "sales" ? sales[k] : metric === "qty" ? qty[k] : rec[k]);
    keys.sort((a, b) => value(b) - value(a));
    const total = keys.reduce((s, k) => s + value(k), 0);
    let cum = 0; let a = 0, b = 0, cc = 0;
    const rows: AbcRow[] = keys.map((k, i) => {
      const prevCum = cum; cum += value(k);
      const cls = prevCum / total < 0.7 ? "A" : prevCum / total < 0.9 ? "B" : "C";
      if (cls === "A") a++; else if (cls === "B") b++; else cc++;
      return { ...this.keyLabel(unit, k), sales: sales[k] * W, qty: qty[k] * W, receipts: rec[k] * W, value: value(k) * W, share: value(k) / total, cum: cum / total, rank: i + 1, cls };
    });
    return { summary: { sales: tSales * W, qty: tQty * W, receipts: tRec * W, units: keys.length, a, b, c: cc }, rows };
  }

  // ---------- attributes ----------
  attributes(c: Conditions): AttributeResult {
    const { tx, W, m } = this;
    const sMask = this.storeMask(c); const iMask = this.itemMask(c); const mMask = this.memberMask(c.member);
    const from = this.dayOf(c.baseStart), to = this.dayOf(c.baseEnd);
    const n = m.members.gender.length;
    const mSales = new Float64Array(n + 1); const mDays = new Uint16Array(n + 1); const mLast = new Int32Array(n + 1).fill(-1);
    const areaSales = new Map<string, { sales: number; tr: number; buyers: Set<number>; stores: Set<number> }>();
    const dow = Array.from({ length: 7 }, () => ({ sales: 0, tr: 0, buyers: new Set<number>() }));
    const hours = new Map<number, { sales: number; tr: number; buyers: Set<number> }>();
    let tSales = 0, tTr = 0, tQty = 0;
    const [lo, hi] = this.range(from, to);
    for (let r = lo; r < hi; r++) {
      const mem = tx.rMember[r]; const s = tx.rStore[r];
      if (!mem || !sMask[s] || !mMask[mem]) continue;
      let amt = 0, q = 0;
      for (let l = tx.rStart[r]; l < tx.rStart[r + 1]; l++) { if (!iMask[tx.lItem[l]]) continue; amt += tx.lAmount[l]; q += tx.lQty[l]; }
      if (!amt) continue;
      const day = tx.rDay[r];
      mSales[mem] += amt; if (mLast[mem] !== day) { mLast[mem] = day; mDays[mem]++; }
      tSales += amt; tTr++; tQty += q;
      const st = m.stores[s];
      const ar = areaSales.get(st.area) ?? { sales: 0, tr: 0, buyers: new Set(), stores: new Set() };
      ar.sales += amt; ar.tr++; ar.buyers.add(mem); ar.stores.add(s); areaSales.set(st.area, ar);
      const dw = new Date(this.startMs + day * 86400000).getUTCDay();
      dow[dw].sales += amt; dow[dw].tr++; dow[dw].buyers.add(mem);
      const h = tx.rHour[r]; const hh = hours.get(h) ?? { sales: 0, tr: 0, buyers: new Set() };
      hh.sales += amt; hh.tr++; hh.buyers.add(mem); hours.set(h, hh);
    }
    let buyers = 0;
    const seg = new Map<string, { buyers: number; sales: number; days: number; repeaters: number }>();
    const freq = new Map<number, { buyers: number; sales: number }>();
    for (let i = 1; i <= n; i++) {
      if (!mDays[i]) continue;
      buyers++;
      const age = m.dims.ages[m.members.age[i - 1]]; const g = m.dims.genders[m.members.gender[i - 1]];
      const key = `${age}|${g}`; const sg = seg.get(key) ?? { buyers: 0, sales: 0, days: 0, repeaters: 0 };
      sg.buyers++; sg.sales += mSales[i]; sg.days += mDays[i]; if (mDays[i] >= 2) sg.repeaters++; seg.set(key, sg);
      const f = freq.get(mDays[i]) ?? { buyers: 0, sales: 0 }; f.buyers++; f.sales += mSales[i]; freq.set(mDays[i], f);
    }
    const ageGender = [];
    for (const age of m.dims.ages) for (const g of m.dims.genders) {
      const sg = seg.get(`${age}|${g}`) ?? { buyers: 0, sales: 0, days: 0, repeaters: 0 };
      ageGender.push({ age, gender: g, buyers: sg.buyers * W, sales: sg.sales * W, avgSpend: sg.buyers ? sg.sales / sg.buyers : 0, avgFreq: sg.buyers ? sg.days / sg.buyers : 0, repeatRate: sg.buyers ? sg.repeaters / sg.buyers : 0, share: buyers ? sg.buyers / buyers : 0 });
    }
    const area = AREAS.filter((a) => areaSales.has(a)).map((a) => {
      const x = areaSales.get(a)!;
      return { area: a, stores: x.stores.size, sales: x.sales * W, transactions: x.tr * W, buyers: x.buyers.size * W, avgBasket: x.sales / x.tr };
    });
    const DOW = ["日曜", "月曜", "火曜", "水曜", "木曜", "金曜", "土曜"];
    const dowRows = dow.map((x, i) => ({ key: String(i), label: DOW[i], sales: x.sales * W, transactions: x.tr * W, buyers: x.buyers.size * W }));
    const hourRows = [...hours.entries()].sort((a, b) => a[0] - b[0]).map(([h, x]) => ({ key: String(h), label: `${h}時`, sales: x.sales * W, transactions: x.tr * W, buyers: x.buyers.size * W }));
    const freqRaw = [...freq.entries()].sort((a, b) => a[0] - b[0]).map(([days, x]) => ({ days, buyers: x.buyers * W, sales: x.sales * W }));
    const freqRows = Array.from({ length: 11 }, (_, i) => {
      const inBucket = freqRaw.filter((f) => (i < 10 ? f.days === i + 1 : f.days >= 11));
      const b = inBucket.reduce((s, f) => s + f.buyers, 0); const sl = inBucket.reduce((s, f) => s + f.sales, 0);
      return { count: i < 10 ? `${i + 1}回` : "11回以上", buyers: b, sales: sl, share: buyers ? b / (buyers * W) : 0, salesShare: tSales ? sl / (tSales * W) : 0 };
    });
    let totalMembers = 0; for (let i = 0; i < n; i++) if (m.members.join[i] <= to) totalMembers++;
    return {
      summary: { activeMembers: buyers * W, sales: tSales * W, transactions: tTr * W, avgBasket: tTr ? tSales / tTr : 0, avgItems: tTr ? tQty / tTr : 0, totalMembers: totalMembers * W },
      ageGender, area, dow: dowRows, hour: hourRows, freq: freqRows, freqRaw,
    };
  }

  // ---------- trend ----------
  trend(c: Conditions, gran: Granularity, axis: TrendAxis, metric: TrendMetric): TrendResult {
    const base = this.trendScan(c, this.dayOf(c.baseStart), this.dayOf(c.baseEnd), gran, axis, metric);
    let compare: TrendResult["compare"] = base.totalSeries.map((v, i) => ({ index: i + 1, base: v, compare: null, baseLabel: base.periods[i], compareLabel: null }));
    let compareTotal: number | null = null;
    if (c.compareEnabled) {
      const cmp = this.trendScan(c, this.dayOf(c.compareStart), this.dayOf(c.compareEnd), gran, "total", metric);
      const len = Math.max(base.periods.length, cmp.periods.length);
      compare = Array.from({ length: len }, (_, i) => ({ index: i + 1, base: base.totalSeries[i] ?? 0, compare: cmp.totalSeries[i] ?? null, baseLabel: base.periods[i] ?? "", compareLabel: cmp.periods[i] ?? null }));
      compareTotal = metric === "price" ? avgOf(cmp.totalSeries) : avgOf(cmp.totalSeries);
    }
    const tot = base.totalSeries;
    let maxI = 0, minI = 0; tot.forEach((v, i) => { if (v > tot[maxI]) maxI = i; if (v < tot[minI]) minI = i; });
    return {
      periods: base.periods, series: base.series, compare, table: base.table,
      totals: {
        base: metric === "price" ? avgOf(tot) : tot.reduce((a, b) => a + b, 0),
        compare: compareTotal,
        max: { period: base.periods[maxI] ?? "", value: tot[maxI] ?? 0 }, min: { period: base.periods[minI] ?? "", value: tot[minI] ?? 0 },
      },
    };
  }

  private trendScan(c: Conditions, from: number, to: number, gran: Granularity, axis: TrendAxis, metric: TrendMetric) {
    const { tx, W, m } = this;
    const sMask = this.storeMask(c); const iMask = this.itemMask(c); const mMask = this.memberMask(c.member);
    const keyOfDay = gran === "month" ? this.dayMonth : gran === "week" ? this.dayWeek : this.dayLabel;
    const periods: string[] = [];
    for (let d = from; d <= to; d++) if (periods[periods.length - 1] !== keyOfDay[d]) periods.push(keyOfDay[d]);
    const pIndex = new Map(periods.map((p, i) => [p, i]));
    const nSeries = axis === "total" ? 1 : axis === "item" ? m.items.length : axis === "minor" ? m.minors.length : axis === "middle" ? m.middles.length : axis === "major" ? m.majors.length : m.depts.length;
    const sales = Array.from({ length: nSeries }, () => new Float64Array(periods.length));
    const qty = Array.from({ length: nSeries }, () => new Float64Array(periods.length));
    const rec = Array.from({ length: nSeries }, () => new Float64Array(periods.length));
    const tSales = new Float64Array(periods.length), tQty = new Float64Array(periods.length), tRec = new Float64Array(periods.length);
    const stores = periods.map(() => new Set<number>()); const memLast = new Int32Array(m.members.gender.length + 1).fill(-1); const memCount = new Float64Array(periods.length);
    const seen = new Int32Array(nSeries).fill(-1);
    const [lo, hi] = this.range(from, to);
    for (let r = lo; r < hi; r++) {
      const s = tx.rStore[r]; const mem = tx.rMember[r];
      if (!sMask[s] || !mMask[mem]) continue;
      const p = pIndex.get(keyOfDay[tx.rDay[r]])!;
      let any = false;
      for (let l = tx.rStart[r]; l < tx.rStart[r + 1]; l++) {
        const it = tx.lItem[l]; if (!iMask[it]) continue;
        const cp = this.categoryPath(it);
        const k = axis === "total" ? 0 : axis === "item" ? it : axis === "minor" ? cp.minor : axis === "middle" ? cp.middle : axis === "major" ? cp.major : cp.dept;
        sales[k][p] += tx.lAmount[l]; qty[k][p] += tx.lQty[l];
        if (seen[k] !== r) { seen[k] = r; rec[k][p]++; }
        tSales[p] += tx.lAmount[l]; tQty[p] += tx.lQty[l]; any = true;
      }
      if (!any) continue;
      tRec[p]++; stores[p].add(s);
      if (mem && memLast[mem] !== p) { memLast[mem] = p; memCount[p]++; }
    }
    const val = (sa: Float64Array, q: Float64Array, rc: Float64Array, i: number) =>
      metric === "sales" ? sa[i] * W : metric === "qty" ? q[i] * W : metric === "receipts" ? rc[i] * W : q[i] ? sa[i] / q[i] : 0;
    const totalSeries = periods.map((_, i) => val(tSales, tQty, tRec, i));
    const name = (k: number) => axis === "total" ? "全体" : axis === "item" ? m.items[k].name : axis === "minor" ? m.minors[k].name : axis === "middle" ? m.middles[k].name : axis === "major" ? m.majors[k].name : m.depts[k].name;
    const ranked = Array.from({ length: nSeries }, (_, k) => k).filter((k) => sales[k].some((v) => v > 0))
      .sort((a, b) => sales[b].reduce((x, y) => x + y, 0) - sales[a].reduce((x, y) => x + y, 0)).slice(0, axis === "total" ? 1 : 15);
    const series = ranked.map((k) => ({ name: name(k), values: periods.map((_, i) => val(sales[k], qty[k], rec[k], i)) }));
    const table = periods.flatMap((p, i) => series.map((sr) => ({ period: p, series: sr.name, value: sr.values[i], stores: stores[i].size, members: memCount[i] * W })));
    return { periods, series, totalSeries, table };
  }

  // ---------- basket ----------
  basket(c: Conditions, level: "minor" | "item", anchor: number): BasketResult {
    const { tx, m, W } = this;
    const sMask = this.storeMask(c); const mMask = this.memberMask(c.member);
    const [lo, hi] = this.range(this.dayOf(c.baseStart), this.dayOf(c.baseEnd));
    const size = level === "item" ? m.items.length : m.minors.length;
    const keyCount = new Float64Array(size); const together = new Float64Array(size); const seen = new Int32Array(size).fill(-1);
    let total = 0, anchorCount = 0;
    const top = this.topMinors(lo, hi, sMask, mMask, 12);
    const topPos = new Int16Array(m.minors.length).fill(-1); top.forEach((mi, i) => (topPos[mi] = i));
    const heatCount = new Float64Array(top.length); const heatPair = new Float64Array(top.length * top.length);
    const present: number[] = []; const topPresent: number[] = [];
    for (let r = lo; r < hi; r++) {
      if (!sMask[tx.rStore[r]] || !mMask[tx.rMember[r]]) continue;
      total++; present.length = 0; topPresent.length = 0;
      let hasAnchor = false;
      for (let l = tx.rStart[r]; l < tx.rStart[r + 1]; l++) {
        const it = tx.lItem[l]; const mi = this.itemMinor[it]; const k = level === "item" ? it : mi;
        if (seen[k] !== r) { seen[k] = r; present.push(k); keyCount[k]++; if (k === anchor) hasAnchor = true; }
        if (topPos[mi] >= 0 && !topPresent.includes(topPos[mi])) topPresent.push(topPos[mi]);
      }
      if (hasAnchor) { anchorCount++; for (const k of present) if (k !== anchor) together[k]++; }
      for (const i of topPresent) { heatCount[i]++; for (const j of topPresent) if (i !== j) heatPair[i * top.length + j]++; }
    }
    const label = (k: number) => {
      if (level === "item") { const it = m.items[k]; const p = this.categoryPath(k); return { code: it.code, name: it.name, path: `${m.middles[p.middle].name} / ${m.minors[p.minor].name}` }; }
      const x = m.minors[k]; const md = m.middles[x.middle]; return { code: x.code, name: x.name, path: `${m.majors[md.major].name} / ${md.name}` };
    };
    const minTogether = Math.max(8, anchorCount * 0.01);
    const rows = [];
    for (let k = 0; k < size; k++) {
      if (k === anchor || together[k] < minTogether) continue;
      if (level === "minor" && false) continue;
      const support = together[k] / total; const confidence = together[k] / anchorCount; const lift = confidence / (keyCount[k] / total);
      rows.push({ ...label(k), together: together[k] * W, support, confidence, lift });
    }
    rows.sort((a, b) => b.lift - a.lift);
    const lift = top.map((_, i) => top.map((__, j) => (i === j || !heatCount[i] || !heatCount[j] ? 0 : (heatPair[i * top.length + j] / total) / ((heatCount[i] / total) * (heatCount[j] / total)))));
    return {
      anchor: { ...label(anchor), receipts: anchorCount * W, share: total ? anchorCount / total : 0 },
      totalReceipts: total * W, rows: rows.slice(0, 25), heat: { labels: top.map((mi) => m.minors[mi].name), lift },
    };
  }
  private topMinors(lo: number, hi: number, sMask: Uint8Array, mMask: Uint8Array, n: number): number[] {
    const { tx, m } = this;
    const count = new Float64Array(m.minors.length); const seen = new Int32Array(m.minors.length).fill(-1);
    for (let r = lo; r < hi; r++) {
      if (!sMask[tx.rStore[r]] || !mMask[tx.rMember[r]]) continue;
      for (let l = tx.rStart[r]; l < tx.rStart[r + 1]; l++) { const mi = this.itemMinor[tx.lItem[l]]; if (seen[mi] !== r) { seen[mi] = r; count[mi]++; } }
    }
    // Prefer everyday categories that are easy to read in a heat map.
    const prefer = ["豆腐", "納豆", "牛乳", "食パン", "プレーンヨーグルト", "鶏卵", "カレールー", "じゃがいも", "玉ねぎ", "にんじん", "ビール", "ポテトチップス", "鍋つゆ", "白菜", "パスタ", "パスタソース"];
    const preferred = prefer.map((p) => m.minors.findIndex((x) => x.name === p)).filter((i) => i >= 0 && count[i] > 0);
    return preferred.slice(0, n);
  }

  // ---------- brand profiling ----------
  profile(c: Conditions, minor: number, brand: string): ProfileResult {
    const { tx, m, W } = this;
    const sMask = this.storeMask(c); const mMask = this.memberMask(c.member);
    const [lo, hi] = this.range(this.dayOf(c.baseStart), this.dayOf(c.baseEnd));
    const n = m.members.gender.length;
    const catBuyer = new Uint8Array(n + 1); const brandBuyer = new Uint8Array(n + 1);
    const brandDays = new Uint16Array(n + 1); const brandLast = new Int32Array(n + 1).fill(-1);
    const brandSales = new Map<string, { sales: number; buyers: Set<number>; pb: boolean }>();
    let bSales = 0;
    for (let r = lo; r < hi; r++) {
      const mem = tx.rMember[r];
      if (!mem || !sMask[tx.rStore[r]] || !mMask[mem]) continue;
      for (let l = tx.rStart[r]; l < tx.rStart[r + 1]; l++) {
        const it = tx.lItem[l]; if (this.itemMinor[it] !== minor) continue;
        const item = m.items[it];
        catBuyer[mem] = 1;
        const bs = brandSales.get(item.brand) ?? { sales: 0, buyers: new Set(), pb: item.pb };
        bs.sales += tx.lAmount[l]; bs.buyers.add(mem); brandSales.set(item.brand, bs);
        if (item.brand === brand) {
          brandBuyer[mem] = 1; bSales += tx.lAmount[l];
          if (brandLast[mem] !== tx.rDay[r]) { brandLast[mem] = tx.rDay[r]; brandDays[mem]++; }
        }
      }
    }
    const totalCatSales = [...brandSales.values()].reduce((s, b) => s + b.sales, 0);
    const brands = [...brandSales.entries()].map(([name, b]) => ({ name, sales: b.sales * W, share: totalCatSales ? b.sales / totalCatSales : 0, buyers: b.buyers.size * W, pb: b.pb })).sort((a, b) => b.sales - a.sales);
    let nb = 0, nc = 0, days = 0, rep = 0;
    for (let i = 1; i <= n; i++) { if (catBuyer[i]) nc++; if (brandBuyer[i]) { nb++; days += brandDays[i]; if (brandDays[i] >= 2) rep++; } }
    const slices = (keyOf: (i: number) => string, keys: string[]): ProfileSlice[] => {
      const bc = new Map<string, number>(); const cc = new Map<string, number>();
      for (let i = 1; i <= n; i++) {
        if (!catBuyer[i]) continue; const k = keyOf(i - 1);
        cc.set(k, (cc.get(k) ?? 0) + 1); if (brandBuyer[i]) bc.set(k, (bc.get(k) ?? 0) + 1);
      }
      return keys.map((k) => { const b = nb ? (bc.get(k) ?? 0) / nb : 0; const cat = nc ? (cc.get(k) ?? 0) / nc : 0; return { key: k, brand: b, category: cat, index: cat ? (b / cat) * 100 : 0 }; });
    };
    const home = (i: number) => m.stores[m.members.home[i]].area;
    const ageGender = m.dims.ages.map((age, ai) => {
      let male = 0, female = 0, catAge = 0, brandAge = 0;
      for (let i = 1; i <= n; i++) {
        if (m.members.age[i - 1] !== ai) continue;
        if (catBuyer[i]) catAge++;
        if (!brandBuyer[i]) continue;
        brandAge++; if (m.members.gender[i - 1] === 1) female++; else male++;
      }
      return { age, male: nb ? male / nb : 0, female: nb ? female / nb : 0, index: catAge && nc && nb ? ((brandAge / nb) / (catAge / nc)) * 100 : 0 };
    });
    return {
      brand, category: m.minors[minor].name, brands,
      kpis: { buyers: nb * W, sales: bSales * W, avgSpend: nb ? bSales / nb : 0, freq: nb ? days / nb : 0, repeatRate: nb ? rep / nb : 0, categoryBuyers: nc * W, penetration: nc ? nb / nc : 0 },
      gender: slices((i) => m.dims.genders[m.members.gender[i]], m.dims.genders),
      age: slices((i) => m.dims.ages[m.members.age[i]], m.dims.ages),
      rank: slices((i) => m.dims.ranks[m.members.rank[i]], m.dims.ranks),
      area: slices(home, AREAS),
      ageGender,
    };
  }

  brandsOf(minor: number): string[] {
    return unique(this.m.items.filter((i) => i.minor === minor).map((i) => i.brand));
  }

  // ---------- brand switching ----------
  switching(c: Conditions, minor: number, a: [string, string], b: [string, string]): SwitchingResult {
    const { m, W } = this;
    const brands = this.brandsOf(minor);
    const mainBrand = (from: string, to: string) => {
      const { tx } = this;
      const sMask = this.storeMask(c); const mMask = this.memberMask(c.member);
      const [lo, hi] = this.range(this.dayOf(from), this.dayOf(to));
      const spend = new Map<number, Float64Array>();
      for (let r = lo; r < hi; r++) {
        const mem = tx.rMember[r];
        if (!mem || !sMask[tx.rStore[r]] || !mMask[mem]) continue;
        for (let l = tx.rStart[r]; l < tx.rStart[r + 1]; l++) {
          const it = tx.lItem[l]; if (this.itemMinor[it] !== minor) continue;
          const bi = brands.indexOf(m.items[it].brand);
          let arr = spend.get(mem); if (!arr) { arr = new Float64Array(brands.length); spend.set(mem, arr); }
          arr[bi] += tx.lAmount[l];
        }
      }
      const main = new Map<number, number>();
      for (const [mem, arr] of spend) { let best = 0; for (let i = 1; i < arr.length; i++) if (arr[i] > arr[best]) best = i; main.set(mem, best); }
      return main;
    };
    const A = mainBrand(a[0], a[1]); const B = mainBrand(b[0], b[1]);
    const nB = brands.length;
    const matrix = Array.from({ length: nB }, () => new Array(nB).fill(0));
    let retained = 0, switched = 0, added = 0, lost = 0;
    const stats = brands.map(() => ({ buyersA: 0, buyersB: 0, retained: 0, gainedFrom: 0, lostTo: 0, newBuyers: 0, lapsed: 0 }));
    for (const [mem, ba] of A) {
      stats[ba].buyersA++;
      const bb = B.get(mem);
      if (bb === undefined) { lost++; stats[ba].lapsed++; continue; }
      matrix[ba][bb]++;
      if (ba === bb) { retained++; stats[ba].retained++; } else { switched++; stats[ba].lostTo++; stats[bb].gainedFrom++; }
    }
    for (const [mem, bb] of B) { stats[bb].buyersB++; if (!A.has(mem)) { added++; stats[bb].newBuyers++; } }
    const flows: SwitchingResult["flows"] = [];
    for (let i = 0; i < nB; i++) for (let j = 0; j < nB; j++) if (i !== j && matrix[i][j]) flows.push({ from: brands[i], to: brands[j], buyers: matrix[i][j] * W });
    flows.sort((x, y) => y.buyers - x.buyers);
    return {
      category: m.minors[minor].name, periodA: `${a[0]} 〜 ${a[1]}`, periodB: `${b[0]} 〜 ${b[1]}`, brands,
      matrix: matrix.map((row) => row.map((v) => v * W)),
      retained: retained * W, switched: switched * W, added: added * W, lost: lost * W, buyersA: A.size * W, buyersB: B.size * W,
      flows,
      byBrand: brands.map((br, i) => ({ brand: br, ...scale(stats[i], W), net: (stats[i].buyersB - stats[i].buyersA) * W })),
    };
  }
}

// ---------- module helpers ----------
export const AREAS = ["関東", "東海", "近畿"];
export const FORMATS = ["食品スーパー", "大型店", "小型店"];
let prefCache: string[] | null = null;
function PREFS(m: Masters) { return (prefCache ??= unique(m.stores.map((s) => s.pref))); }
function unique<T>(arr: T[]): T[] { return [...new Set(arr)]; }
function avgOf(a: number[]) { return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0; }
function pct(v: number) { return `${(v * 100).toFixed(1)}%`; }
function signedPct(v: number) { return `${v >= 0 ? "+" : ""}${(v * 100).toFixed(1)}%`; }
function scale<T extends Record<string, number>>(o: T, w: number): T { return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v * w])) as T; }
function isoWeek(dt: Date): string {
  const d = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate()));
  const day = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

let enginePromise: Promise<Engine> | null = null;
export function loadEngine(): Promise<Engine> {
  enginePromise ??= Promise.all([
    fetch(`${BASE_PATH}/data/masters.json`).then((r) => { if (!r.ok) throw new Error(`masters.json: HTTP ${r.status}`); return r.json(); }),
    fetch(`${BASE_PATH}/data/tx.bin`).then((r) => { if (!r.ok) throw new Error(`tx.bin: HTTP ${r.status}`); return r.arrayBuffer(); }),
  ]).then(([m, buf]) => new Engine(m as Masters, buf));
  return enginePromise;
}
