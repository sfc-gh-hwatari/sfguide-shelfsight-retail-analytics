// Prepared answers for Ask ShelfSight in sample mode. The wording is written in
// advance, but every number is computed from the bundled data by the engine, so
// the answer always matches what the analysis screens show. The SQL shows what
// Live mode would run on the planned SHELFSIGHT_DB.RETAIL schema (see README).
import type { Engine } from "./sample-engine";
import type { AskAnswer, Conditions } from "./types";
import { DEFAULT_CONDITIONS } from "./conditions";
import { jp, monthLabel, pct, signed, yen, yenJp } from "./format";

const C = (p: Partial<Conditions>): Conditions => ({ ...DEFAULT_CONDITIONS, compareEnabled: false, ...p });
const STEPS = ["質問を解釈しています", "セマンティックビュー SHELFSIGHT_SV を確認しています", "SQL を生成しています", "Snowflake でクエリを実行しています", "結果を要約しています"];

export interface AskQuestion { id: string; question: string; keywords: string[]; build: (e: Engine) => AskAnswer }

export const QUESTIONS: AskQuestion[] = [
  {
    id: "top-items",
    question: "直近3か月の売上上位10商品は？",
    keywords: ["上位", "トップ", "売れ筋", "ランキング"],
    build: (e) => {
      const r = e.abc(C({ baseStart: "2026-08-01", baseEnd: "2026-10-31" }), "item", "item", "sales");
      const top = r.rows.slice(0, 10);
      const share = top.reduce((s, x) => s + x.share, 0);
      const middles = [...new Set(top.map((x) => (x.sub ?? "").split(" / ")[0]))].slice(0, 3);
      return {
        id: "top-items", question: "直近3か月の売上上位10商品は？", steps: STEPS,
        answer: `2026年8〜10月の売上上位10商品です。1位は **${top[0].name}**（${yenJp(top[0].sales)}）。上位10商品で全体の **${pct(share)}** を占めます。\n\n上位には${middles.join("・")}の商品が並びます。数量ベースで見たい場合は ABC分析で指標を「販売数量」に切り替えてください。`,
        sql: `SELECT i.item_name, i.maker_name,
       SUM(l.amount)                    AS sales,
       RATIO_TO_REPORT(SUM(l.amount)) OVER () AS share
FROM   SHELFSIGHT_DB.RETAIL.RECEIPT_LINES l
JOIN   SHELFSIGHT_DB.RETAIL.RECEIPTS r ON r.receipt_id = l.receipt_id
JOIN   SHELFSIGHT_DB.RETAIL.ITEMS    i ON i.jan_code   = l.jan_code
WHERE  r.sales_date BETWEEN '2026-08-01' AND '2026-10-31'
GROUP  BY i.item_name, i.maker_name
ORDER  BY sales DESC
LIMIT  10;`,
        columns: [{ key: "rank", label: "順位", format: "num" }, { key: "name", label: "商品", format: "text" }, { key: "maker", label: "中分類 / メーカー", format: "text" }, { key: "sales", label: "売上金額", format: "yen" }, { key: "share", label: "構成比", format: "pct" }],
        rows: top.map((x) => ({ rank: x.rank, name: x.name, maker: x.sub ?? "", sales: x.sales, share: x.share })),
        chart: { type: "bar", x: "name", y: "sales" }, verified: true,
      };
    },
  },
  {
    id: "area-yoy",
    question: "エリア別の売上と客単価を前年同期と比べて",
    keywords: ["エリア", "地域", "関東", "近畿", "東海"],
    build: (e) => {
      const cur = e.abc(C({ baseStart: "2026-05-01", baseEnd: "2026-10-31" }), "store", "area", "sales").rows;
      const prev = e.abc(C({ baseStart: "2025-05-01", baseEnd: "2025-10-31" }), "store", "area", "sales").rows;
      const rows = cur.map((x) => {
        const p = prev.find((y) => y.code === x.code);
        return { area: x.name, sales: x.sales, yoy: p ? x.sales / p.sales - 1 : 0, avg: x.sales / x.receipts, avgYoy: p ? (x.sales / x.receipts) / (p.sales / p.receipts) - 1 : 0 };
      });
      const worst = [...rows].sort((a, b) => a.yoy - b.yoy)[0];
      const best = [...rows].sort((a, b) => b.yoy - a.yoy)[0];
      const avgSpread = Math.max(...rows.map((x) => Math.abs(x.avgYoy)));
      const countDriven = avgSpread < Math.abs(worst.yoy - best.yoy) / 3;
      return {
        id: "area-yoy", question: "エリア別の売上と客単価を前年同期と比べて", steps: STEPS,
        answer: `2026年5〜10月と前年同期の比較です。売上の伸びが最も大きいのは **${best.area}**（${signed(best.yoy)}）、最も小さいのは **${worst.area}**（${signed(worst.yoy)}）です。${countDriven ? `客単価の前年比は ${signed(Math.min(...rows.map((x) => x.avgYoy)))}〜${signed(Math.max(...rows.map((x) => x.avgYoy)))} にとどまり、売上の差は主に客数の違いから来ています。` : "客単価の動きもエリアによって異なります。"}\n\nどの店舗が影響しているかは、ABC分析を「店舗別」に切り替えると確認できます。`,
        sql: `WITH base AS (
  SELECT s.area,
         IFF(r.sales_date >= '2026-05-01', 'cur', 'prev') AS period,
         SUM(l.amount) AS sales,
         COUNT(DISTINCT r.receipt_id) AS receipts
  FROM   SHELFSIGHT_DB.RETAIL.RECEIPT_LINES l
  JOIN   SHELFSIGHT_DB.RETAIL.RECEIPTS r ON r.receipt_id = l.receipt_id
  JOIN   SHELFSIGHT_DB.RETAIL.STORES   s ON s.store_code = r.store_code
  WHERE  r.sales_date BETWEEN '2025-05-01' AND '2025-10-31'
     OR  r.sales_date BETWEEN '2026-05-01' AND '2026-10-31'
  GROUP  BY 1, 2
)
SELECT area,
       MAX(IFF(period = 'cur', sales, NULL))                        AS sales,
       MAX(IFF(period = 'cur', sales, NULL)) / MAX(IFF(period = 'prev', sales, NULL)) - 1 AS sales_yoy,
       MAX(IFF(period = 'cur', sales / receipts, NULL))             AS avg_spend,
       MAX(IFF(period = 'cur', sales / receipts, NULL)) / MAX(IFF(period = 'prev', sales / receipts, NULL)) - 1 AS avg_spend_yoy
FROM   base GROUP BY area ORDER BY sales DESC;`,
        columns: [{ key: "area", label: "エリア", format: "text" }, { key: "sales", label: "売上金額", format: "yen" }, { key: "yoy", label: "売上 前年比", format: "delta" }, { key: "avg", label: "客単価", format: "yen" }, { key: "avgYoy", label: "客単価 前年比", format: "delta" }],
        rows: rows.map((x) => ({ ...x })), chart: { type: "bar", x: "area", y: "sales" }, verified: true,
      };
    },
  },
  {
    id: "segment-categories",
    question: "30代女性がよく買っているカテゴリは？",
    keywords: ["30代", "女性", "年代", "属性"],
    build: (e) => {
      const period = { baseStart: "2025-11-01", baseEnd: "2026-10-31" };
      const seg = e.abc(C({ ...period, member: { enabled: true, genders: ["女性"], ages: ["30代"], ranks: [] } }), "item", "middle", "sales").rows;
      const all = e.abc(C({ ...period, member: { enabled: true, genders: [], ages: [], ranks: [] } }), "item", "middle", "sales").rows;
      const rows = seg.map((x) => { const a = all.find((y) => y.code === x.code); return { name: x.name, path: x.sub ?? "", share: x.share, index: a ? (x.share / a.share) * 100 : 0 }; })
        .filter((x) => x.share >= 0.01).sort((a, b) => b.index - a.index).slice(0, 10);
      const low = [...rows].sort((a, b) => a.index - b.index)[0];
      return {
        id: "segment-categories", question: "30代女性がよく買っているカテゴリは？", steps: STEPS,
        answer: `会員全体の売上構成比を 100 としたときの指数で、中分類を並べました（直近1年）。30代女性は **${rows[0].name}**（指数 ${Math.round(rows[0].index)}）、**${rows[1].name}**（${Math.round(rows[1].index)}）、**${rows[2].name}**（${Math.round(rows[2].index)}）の比率が特に高くなっています。表の中で最も低いのは ${low.name}（${Math.round(low.index)}）です。\n\n分析条件の顧客を「女性・30代」にすると、ABC分析やバスケット分析もこの層に絞って見られます。`,
        sql: `WITH seg AS (
  SELECT c.middle_name,
         SUM(IFF(m.gender = '女性' AND m.age_band = '30代', l.amount, 0)) AS seg_sales,
         SUM(l.amount) AS all_sales
  FROM   SHELFSIGHT_DB.RETAIL.RECEIPT_LINES l
  JOIN   SHELFSIGHT_DB.RETAIL.RECEIPTS   r ON r.receipt_id = l.receipt_id
  JOIN   SHELFSIGHT_DB.RETAIL.MEMBERS    m ON m.member_id  = r.member_id
  JOIN   SHELFSIGHT_DB.RETAIL.ITEMS      c ON c.jan_code   = l.jan_code
  WHERE  r.sales_date BETWEEN '2025-11-01' AND '2026-10-31'
  GROUP  BY c.middle_name
)
SELECT middle_name,
       seg_sales / SUM(seg_sales) OVER ()                                   AS seg_share,
       (seg_sales / SUM(seg_sales) OVER ()) / (all_sales / SUM(all_sales) OVER ()) * 100 AS index_vs_all
FROM   seg
QUALIFY seg_share >= 0.01
ORDER  BY index_vs_all DESC
LIMIT  10;`,
        columns: [{ key: "name", label: "中分類", format: "text" }, { key: "path", label: "大分類", format: "text" }, { key: "share", label: "30代女性の構成比", format: "pct" }, { key: "index", label: "指数（全体=100）", format: "num" }],
        rows: rows.map((x) => ({ ...x, index: Math.round(x.index) })), chart: { type: "bar", x: "name", y: "index" }, verified: true,
      };
    },
  },
  {
    id: "pb-switch",
    question: "PB のプレーンヨーグルトはどのブランドから客を獲得した？",
    keywords: ["PB", "ヨーグルト", "スイッチ", "乗り換え", "獲得"],
    build: (e) => {
      const minor = e.m.minors.findIndex((x) => x.name === "プレーンヨーグルト");
      const r = e.switching(C({}), minor, ["2025-03-01", "2025-08-31"], ["2025-09-01", "2026-02-28"]);
      const into = r.flows.filter((f) => f.to === "はれのひセレクト");
      const pb = r.byBrand.find((b) => b.brand === "はれのひセレクト");
      const total = into.reduce((s, f) => s + f.buyers, 0);
      return {
        id: "pb-switch", question: "PB のプレーンヨーグルトはどのブランドから客を獲得した？", steps: STEPS,
        answer: `2025年9月の PB 発売前後の半年ずつを比べました。他ブランドから PB に切り替えた会員は **${jp(total)}人** で、そのうち **${into[0]?.from ?? "—"}** からが ${pct(total ? (into[0]?.buyers ?? 0) / total : 0)} を占めます。\n\nPB はさらにカテゴリ新規の会員を ${jp(pb?.newBuyers ?? 0)}人 獲得しています。ブランド › スイッチング で期間を変えて確かめられます。`,
        sql: `WITH main_brand AS (
  SELECT r.member_id,
         IFF(r.sales_date < '2025-09-01', 'A', 'B') AS period,
         i.brand_name,
         SUM(l.amount) AS spend
  FROM   SHELFSIGHT_DB.RETAIL.RECEIPT_LINES l
  JOIN   SHELFSIGHT_DB.RETAIL.RECEIPTS r ON r.receipt_id = l.receipt_id
  JOIN   SHELFSIGHT_DB.RETAIL.ITEMS    i ON i.jan_code   = l.jan_code
  WHERE  i.minor_name = 'プレーンヨーグルト'
    AND  r.member_id IS NOT NULL
    AND  r.sales_date BETWEEN '2025-03-01' AND '2026-02-28'
  GROUP  BY 1, 2, 3
  QUALIFY ROW_NUMBER() OVER (PARTITION BY r.member_id, period ORDER BY spend DESC) = 1
)
SELECT a.brand_name AS from_brand, COUNT(*) AS members
FROM   main_brand a
JOIN   main_brand b ON b.member_id = a.member_id AND a.period = 'A' AND b.period = 'B'
WHERE  b.brand_name = 'はれのひセレクト' AND a.brand_name <> b.brand_name
GROUP  BY 1 ORDER BY members DESC;`,
        columns: [{ key: "from", label: "切り替え元ブランド", format: "text" }, { key: "buyers", label: "会員数", format: "num" }, { key: "share", label: "構成比", format: "pct" }],
        rows: into.map((f) => ({ from: f.from, buyers: f.buyers, share: total ? f.buyers / total : 0 })), chart: { type: "bar", x: "from", y: "buyers" }, verified: true,
      };
    },
  },
  {
    id: "tofu-basket",
    question: "豆腐と一緒に買われやすい商品は？",
    keywords: ["豆腐", "一緒", "併売", "バスケット", "同時"],
    build: (e) => {
      const minor = e.m.minors.findIndex((x) => x.name === "豆腐");
      const r = e.basket(C({ baseStart: "2025-11-01", baseEnd: "2026-10-31" }), "minor", minor);
      const rows = r.rows.slice(0, 8);
      const hotpot = rows.filter((x) => x.name === "鍋つゆ" || x.name === "白菜").map((x) => x.name);
      return {
        id: "tofu-basket", question: "豆腐と一緒に買われやすい商品は？", steps: STEPS,
        answer: `直近1年で豆腐を含むレシートは **${jp(r.anchor.receipts)}件**（全体の ${pct(r.anchor.share)}）でした。最もリフトが高いのは **${rows[0].name}**（リフト ${rows[0].lift.toFixed(2)}）で、豆腐を含むレシートの ${pct(rows[0].confidence)} に一緒に入っています。\n\n${hotpot.length ? `${hotpot.join("・")}のような鍋の材料が上位に入ります。季節で入れ替わるので、期間を冬に絞ると差がよりはっきり出ます。` : "期間を変えると、季節で上位が入れ替わります。"}`,
        sql: `WITH baskets AS (
  SELECT DISTINCT l.receipt_id, i.minor_name
  FROM   SHELFSIGHT_DB.RETAIL.RECEIPT_LINES l
  JOIN   SHELFSIGHT_DB.RETAIL.RECEIPTS r ON r.receipt_id = l.receipt_id
  JOIN   SHELFSIGHT_DB.RETAIL.ITEMS    i ON i.jan_code   = l.jan_code
  WHERE  r.sales_date BETWEEN '2025-11-01' AND '2026-10-31'
),
total     AS (SELECT COUNT(DISTINCT receipt_id) AS n FROM baskets),
item_freq AS (SELECT minor_name, COUNT(*) AS n FROM baskets GROUP BY minor_name),
anchor    AS (SELECT receipt_id FROM baskets WHERE minor_name = '豆腐')
SELECT b.minor_name,
       COUNT(*)                                  AS together,
       COUNT(*) / (SELECT COUNT(*) FROM anchor)  AS confidence,
       confidence / (f.n / (SELECT n FROM total)) AS lift
FROM   baskets b
JOIN   anchor    a USING (receipt_id)
JOIN   item_freq f ON f.minor_name = b.minor_name
WHERE  b.minor_name <> '豆腐'
GROUP  BY b.minor_name, f.n
ORDER  BY lift DESC
LIMIT  8;`,
        columns: [{ key: "name", label: "併売カテゴリ", format: "text" }, { key: "confidence", label: "信頼度", format: "pct" }, { key: "lift", label: "リフト", format: "num" }],
        rows: rows.map((x) => ({ name: x.name, confidence: x.confidence, lift: Number(x.lift.toFixed(2)) })), chart: { type: "bar", x: "name", y: "lift" }, verified: true,
      };
    },
  },
  {
    id: "monthly-trend",
    question: "月別の売上推移と前年比を見せて",
    keywords: ["月別", "推移", "前年比", "トレンド", "月次"],
    build: (e) => {
      const o = e.overview();
      const rows = o.trend.slice(-12).map((t) => ({ month: t.month, sales: t.sales, yoy: t.lastYear ? t.sales / t.lastYear - 1 : 0 }));
      const best = [...rows].sort((a, b) => b.sales - a.sales)[0];
      const total = rows.reduce((s, r) => s + r.sales, 0);
      const prevTotal = o.trend.slice(-12).reduce((s, t) => s + (t.lastYear ?? 0), 0);
      return {
        id: "monthly-trend", question: "月別の売上推移と前年比を見せて", steps: STEPS,
        answer: `直近12か月（${monthLabel(rows[0].month)}〜${monthLabel(rows[rows.length - 1].month)}）の売上は **${yenJp(total)}**、前年比 **${signed(total / prevTotal - 1)}** です。最も売上が大きいのは **${monthLabel(best.month)}**（${yenJp(best.sales)}）${best.month.endsWith("-12") ? "で、年末の需要が押し上げています" : "です"}。\n\nカテゴリ別の動きはトレンド画面で、集計軸を部門や小分類に切り替えて確認できます。`,
        sql: `SELECT DATE_TRUNC('month', r.sales_date) AS month,
       SUM(l.amount)                     AS sales,
       SUM(l.amount) / LAG(SUM(l.amount), 12) OVER (ORDER BY DATE_TRUNC('month', r.sales_date)) - 1 AS yoy
FROM   SHELFSIGHT_DB.RETAIL.RECEIPT_LINES l
JOIN   SHELFSIGHT_DB.RETAIL.RECEIPTS r ON r.receipt_id = l.receipt_id
GROUP  BY month
ORDER  BY month DESC
LIMIT  12;`,
        columns: [{ key: "month", label: "月", format: "text" }, { key: "sales", label: "売上金額", format: "yen" }, { key: "yoy", label: "前年比", format: "delta" }],
        rows, chart: { type: "line", x: "month", y: "sales" }, verified: true,
      };
    },
  },
];

export function matchQuestion(text: string): AskQuestion | null {
  const t = text.trim();
  if (!t) return null;
  const exact = QUESTIONS.find((q) => q.question === t);
  if (exact) return exact;
  let best: AskQuestion | null = null; let score = 0;
  for (const q of QUESTIONS) {
    const s = q.keywords.reduce((n, k) => n + (t.includes(k) ? 1 : 0), 0);
    if (s > score) { score = s; best = q; }
  }
  return score > 0 ? best : null;
}

export function formatCell(v: string | number, f?: "yen" | "num" | "pct" | "delta" | "text"): string {
  if (typeof v === "string") return v;
  if (f === "yen") return v >= 1e8 ? yenJp(v) : yen(v);
  if (f === "pct") return pct(v);
  if (f === "delta") return signed(v);
  if (f === "num") return Number.isInteger(v) ? v.toLocaleString("ja-JP") : v.toFixed(2);
  return String(v);
}
