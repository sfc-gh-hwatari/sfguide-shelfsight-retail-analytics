import type { Conditions } from "./types";

export const DEFAULT_CONDITIONS: Conditions = {
  baseStart: "2026-05-01",
  baseEnd: "2026-10-31",
  compareEnabled: true,
  compareStart: "2025-05-01",
  compareEnd: "2025-10-31",
  stores: [], formats: [], areas: [],
  depts: [], majors: [], middles: [], minors: [],
  member: { enabled: false, genders: [], ages: [], ranks: [] },
};

export const DATA_MIN = "2024-11-01";
export const DATA_MAX = "2026-10-31";

const KEY = "shelfsight-conditions";
const SAVED_KEY = "shelfsight-saved-conditions";

export interface SavedCondition { id: string; name: string; conditions: Conditions; savedAt: string }

export function loadConditions(): Conditions {
  if (typeof window === "undefined") return DEFAULT_CONDITIONS;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT_CONDITIONS;
    return { ...DEFAULT_CONDITIONS, ...JSON.parse(raw), member: { ...DEFAULT_CONDITIONS.member, ...(JSON.parse(raw).member ?? {}) } };
  } catch { return DEFAULT_CONDITIONS; }
}
export function storeConditions(c: Conditions) {
  try { window.localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* storage may be blocked */ }
}
export function loadSaved(): SavedCondition[] {
  try { return JSON.parse(window.localStorage.getItem(SAVED_KEY) ?? "[]"); } catch { return []; }
}
export function storeSaved(list: SavedCondition[]) {
  try { window.localStorage.setItem(SAVED_KEY, JSON.stringify(list)); } catch { /* ignore */ }
}

export const PRESETS: { name: string; conditions: Partial<Conditions> }[] = [
  { name: "直近6か月 × 前年同期", conditions: { baseStart: "2026-05-01", baseEnd: "2026-10-31", compareEnabled: true, compareStart: "2025-05-01", compareEnd: "2025-10-31" } },
  { name: "直近1年 × 前年", conditions: { baseStart: "2025-11-01", baseEnd: "2026-10-31", compareEnabled: true, compareStart: "2024-11-01", compareEnd: "2025-10-31" } },
  { name: "夏（6〜8月）", conditions: { baseStart: "2026-06-01", baseEnd: "2026-08-31", compareEnabled: true, compareStart: "2025-06-01", compareEnd: "2025-08-31" } },
  { name: "年末年始（12〜1月）", conditions: { baseStart: "2025-12-01", baseEnd: "2026-01-31", compareEnabled: true, compareStart: "2024-12-01", compareEnd: "2025-01-31" } },
];
