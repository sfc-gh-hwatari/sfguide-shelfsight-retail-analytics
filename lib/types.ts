// Shared types for ShelfSight. Screens only talk to the DataSource in lib/source.ts.

export type Metric = "sales" | "qty" | "receipts";
export type TrendMetric = Metric | "price";

export interface MemberCondition {
  enabled: boolean;
  genders: string[];
  ages: string[];
  ranks: string[];
}

export interface Conditions {
  baseStart: string; // YYYY-MM-DD
  baseEnd: string;
  compareEnabled: boolean;
  compareStart: string;
  compareEnd: string;
  stores: string[]; // store codes; [] = all
  formats: string[]; // 業態; [] = all
  areas: string[]; // [] = all
  depts: string[]; // category codes at each level; [] = all
  majors: string[];
  middles: string[];
  minors: string[];
  member: MemberCondition;
}

export interface Store { code: string; name: string; area: string; pref: string; format: string; opened: number; sizeTsubo: number }
export interface Dept { code: string; name: string }
export interface Major { code: string; name: string; dept: number }
export interface Middle { code: string; name: string; major: number }
export interface Minor { code: string; name: string; middle: number }
export interface Item { code: string; name: string; minor: number; brand: string; maker: string; price: number; pb: boolean; from: number }

export interface Masters {
  meta: { name: string; start: string; days: number; weight: number; receipts: number; lines: number; layout: number[]; notes: string; pbLaunch: string; competitorOpen: string };
  stores: Store[];
  depts: Dept[];
  majors: Major[];
  middles: Middle[];
  minors: Minor[];
  items: Item[];
  members: { gender: number[]; age: number[]; rank: number[]; home: number[]; join: number[] };
  dims: { ages: string[]; ranks: string[]; genders: string[] };
}

export interface Kpi { cur: number; prev: number }

export interface OverviewData {
  month: string; // YYYY-MM
  prevMonth: string;
  kpis: { sales: Kpi; receipts: Kpi; avgSpend: Kpi; items: Kpi; memberShare: Kpi; pbShare: Kpi };
  spark: { month: string; sales: number; receipts: number; avgSpend: number; items: number; memberShare: number; pbShare: number }[];
  trend: { month: string; sales: number; lastYear: number | null }[];
  depts: { name: string; sales: number }[];
  findings: Finding[];
  totals: { stores: number; members: number; items: number; receipts: number };
}

export interface Finding { id: string; tag: string; title: string; detail: string; href: string }

export type AbcTab = "item" | "store";
export type AbcUnit = "item" | "minor" | "middle" | "major" | "dept" | "store" | "area" | "format" | "pref";

export interface AbcRow {
  code: string; name: string; sub?: string; sales: number; qty: number; receipts: number;
  value: number; share: number; cum: number; rank: number; cls: "A" | "B" | "C";
}
export interface AbcSummary { sales: number; qty: number; receipts: number; units: number; a: number; b: number; c: number }
export interface AbcResult { summary: AbcSummary; compare: AbcSummary | null; rows: AbcRow[] }

export interface AttributeSummary { activeMembers: number; sales: number; transactions: number; avgBasket: number; avgItems: number; totalMembers: number }
export interface AgeGenderRow { age: string; gender: string; buyers: number; sales: number; avgSpend: number; avgFreq: number; repeatRate: number; share: number }
export interface AreaRow { area: string; stores: number; sales: number; transactions: number; buyers: number; avgBasket: number }
export interface BehaviorRow { key: string; label: string; sales: number; transactions: number; buyers: number }
export interface FreqRow { count: string; buyers: number; sales: number; share: number; salesShare: number }
export interface AttributeResult { summary: AttributeSummary; ageGender: AgeGenderRow[]; area: AreaRow[]; dow: BehaviorRow[]; hour: BehaviorRow[]; freq: FreqRow[]; freqRaw: { days: number; buyers: number; sales: number }[] }

export type Granularity = "month" | "week" | "day";
export type TrendAxis = "total" | "dept" | "major" | "middle" | "minor" | "item";
export interface TrendResult {
  periods: string[];
  series: { name: string; values: number[] }[];
  compare: { index: number; base: number; compare: number | null; baseLabel: string; compareLabel: string | null }[];
  table: { period: string; series: string; value: number; stores: number; members: number }[];
  totals: { base: number; compare: number | null; max: { period: string; value: number }; min: { period: string; value: number } };
}

export interface BasketRow { code: string; name: string; path: string; together: number; support: number; confidence: number; lift: number }
export interface BasketResult {
  anchor: { code: string; name: string; path: string; receipts: number; share: number };
  totalReceipts: number;
  rows: BasketRow[];
  heat: { labels: string[]; lift: number[][] };
}

export interface ProfileSlice { key: string; brand: number; category: number; index: number }
export interface ProfileResult {
  brand: string; category: string;
  brands: { name: string; sales: number; share: number; buyers: number; pb: boolean }[];
  kpis: { buyers: number; sales: number; avgSpend: number; freq: number; repeatRate: number; categoryBuyers: number; penetration: number };
  gender: ProfileSlice[]; age: ProfileSlice[]; rank: ProfileSlice[]; area: ProfileSlice[];
  ageGender: { age: string; male: number; female: number; index: number }[];
}

export interface SwitchingResult {
  category: string; periodA: string; periodB: string;
  brands: string[];
  matrix: number[][]; // [from A][to B] buyers
  retained: number; switched: number; added: number; lost: number; buyersA: number; buyersB: number;
  flows: { from: string; to: string; buyers: number }[];
  byBrand: { brand: string; buyersA: number; buyersB: number; retained: number; gainedFrom: number; lostTo: number; newBuyers: number; lapsed: number; net: number }[];
}

export interface AskAnswer {
  id: string;
  question: string;
  steps: string[];
  answer: string; // markdown
  sql: string;
  columns: { key: string; label: string; format?: "yen" | "num" | "pct" | "delta" | "text" }[];
  rows: Record<string, string | number>[];
  chart?: { type: "bar" | "line"; x: string; y: string };
  verified?: boolean;
}
