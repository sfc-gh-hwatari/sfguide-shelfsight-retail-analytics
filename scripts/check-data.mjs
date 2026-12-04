// Quick look at the generated sample: names, totals, and whether the planted
// patterns are visible. Run after `npm run generate-data`.
import { readFileSync } from "node:fs";

const m = JSON.parse(readFileSync("public/data/masters.json", "utf8"));
const buf = readFileSync("public/data/tx.bin");
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const { receipts: N, lines: L, layout, weight: W } = m.meta;
const rDay = new Uint16Array(ab, layout[0], N), rStore = new Uint8Array(ab, layout[1], N), rMember = new Uint16Array(ab, layout[2], N);
const rStart = new Uint32Array(ab, layout[4], N + 1), lItem = new Uint16Array(ab, layout[5], L), lAmount = new Uint16Array(ab, layout[7], L);

const show = (label, v) => console.log(label.padEnd(28), v);
const sample = (q) => m.items.filter((i) => i.name.includes(q)).slice(0, 3).map((i) => `${i.name} ¥${i.price}`).join(" | ");
for (const q of ["豆腐", "牛乳", "納豆", "ビール", "弁当", "ヨーグルト"]) show(`items ${q}`, sample(q));

let sales = 0;
for (let l = 0; l < L; l++) sales += lAmount[l];
show("total sales (scaled, 億円)", ((sales * W) / 1e8).toFixed(1));
show("avg lines per receipt", (L / N).toFixed(2));
show("avg spend per receipt", Math.round(sales / N));
show("member receipt share", (rMember.reduce((a, v) => a + (v ? 1 : 0), 0) / N).toFixed(2));

// PB yogurt share before / after launch
const minorOf = (it) => m.minors[m.items[it].minor].name;
const shareBy = (from, to) => {
  let pb = 0, all = 0;
  for (let r = 0; r < N; r++) if (rDay[r] >= from && rDay[r] < to)
    for (let l = rStart[r]; l < rStart[r + 1]; l++) if (minorOf(lItem[l]) === "プレーンヨーグルト") { all++; if (m.items[lItem[l]].pb) pb++; }
  return (pb / all).toFixed(2);
};
show("PB plain yogurt share before", shareBy(120, 304));
show("PB plain yogurt share after", shareBy(304, 730));

// lift tofu x natto
let t = 0, n = 0, both = 0;
for (let r = 0; r < N; r++) {
  let ht = false, hn = false;
  for (let l = rStart[r]; l < rStart[r + 1]; l++) { const mn = minorOf(lItem[l]); if (mn === "豆腐") ht = true; if (mn === "納豆") hn = true; }
  if (ht) t++; if (hn) n++; if (ht && hn) both++;
}
show("lift 豆腐 x 納豆", ((both / N) / ((t / N) * (n / N))).toFixed(2));

// competitor effect: 近畿 小型店 receipts / day before and after 2026-04
const kinkiSmall = new Set(m.stores.map((s, i) => (s.area === "近畿" && s.format === "小型店" ? i : -1)).filter((i) => i >= 0));
let a = 0, b = 0;
for (let r = 0; r < N; r++) if (kinkiSmall.has(rStore[r])) { if (rDay[r] >= 516 && rDay[r] < 516 + 183) b++; else if (rDay[r] >= 516 - 365 && rDay[r] < 516 - 365 + 183) a++; }
show("近畿小型店 客数 YoY", (b / a - 1).toFixed(2));

// 30-40代女性 share of member sales: 惣菜 vs all departments
const deliDept = m.depts.findIndex((d) => d.name === "惣菜");
const deptOf = (it) => m.majors[m.middles[m.minors[m.items[it].minor].middle].major].dept;
let segDeli = 0, allDeli = 0, segAll = 0, allAll = 0;
for (let r = 0; r < N; r++) {
  const mem = rMember[r]; if (!mem) continue;
  const g = m.members.gender[mem - 1], age = m.members.age[mem - 1];
  const seg = g === 1 && (age === 2 || age === 3);
  for (let l = rStart[r]; l < rStart[r + 1]; l++) {
    const amt = lAmount[l]; allAll += amt; if (seg) segAll += amt;
    if (deptOf(lItem[l]) === deliDept) { allDeli += amt; if (seg) segDeli += amt; }
  }
}
show("30-40代女性 share 惣菜/全体", `${(segDeli / allDeli).toFixed(3)} / ${(segAll / allAll).toFixed(3)}`);
