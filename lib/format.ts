export function yen(v: number): string {
  return `¥${Math.round(v).toLocaleString("ja-JP")}`;
}
/** 1.2億 / 3,400万 / 12,345 style for large Japanese numbers. */
export function jp(v: number, unit = ""): string {
  const a = Math.abs(v);
  if (a >= 1e8) return `${(v / 1e8).toFixed(a >= 1e10 ? 0 : 1)}億${unit}`;
  if (a >= 1e4) return `${(v / 1e4).toFixed(a >= 1e6 ? 0 : 1)}万${unit}`;
  return `${Math.round(v).toLocaleString("ja-JP")}${unit}`;
}
export function yenJp(v: number): string {
  return `¥${jp(v)}`;
}
export function num(v: number, digits = 0): string {
  return v.toLocaleString("ja-JP", { maximumFractionDigits: digits, minimumFractionDigits: digits });
}
export function pct(v: number, digits = 1): string {
  return `${(v * 100).toFixed(digits)}%`;
}
export function delta(cur: number, prev: number): number | null {
  return prev ? cur / prev - 1 : null;
}
export function signed(v: number, digits = 1): string {
  return `${v >= 0 ? "+" : ""}${(v * 100).toFixed(digits)}%`;
}
export function axisShort(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e8) return `${(v / 1e8).toFixed(a >= 1e9 ? 0 : 1)}億`;
  if (a >= 1e4) return `${(v / 1e4).toFixed(0)}万`;
  return `${Math.round(v)}`;
}
export function monthLabel(ym: string): string {
  const [y, m] = ym.split("-");
  return `${y}年${Number(m)}月`;
}
export function shortMonth(ym: string): string {
  const [y, m] = ym.split("-");
  return `${y.slice(2)}/${m}`;
}
