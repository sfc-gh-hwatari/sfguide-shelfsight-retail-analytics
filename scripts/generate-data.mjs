// Generates the synthetic ID-POS data set used by ShelfSight's sample mode.
// Everything here is fictional: the chain (はれのひマート), makers and brands are
// invented; place names are only used to name stores. The data is deterministic
// (fixed seed) so screenshots and sample answers stay stable between runs.
//
// Output:
//   public/data/masters.json  stores, category tree, items, members, metadata
//   public/data/tx.bin        receipts and receipt lines as column arrays
//
// Each sampled receipt and member stands for WEIGHT real ones, so totals read
// like a 24-store regional chain while the files stay small.
import { mkdirSync, writeFileSync } from "node:fs";

const WEIGHT = 320;
const START = "2024-11-01";
const DAYS = 730; // 2024-11-01 .. 2026-10-31
const SAMPLE_MEMBERS = 6000;

// ---------- deterministic random ----------
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261204);
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const chance = (p) => rnd() < p;
function poisson(lambda) {
  if (lambda > 30) return Math.max(0, Math.round(lambda + Math.sqrt(lambda) * gauss()));
  const l = Math.exp(-lambda); let k = 0; let p = 1;
  do { k++; p *= rnd(); } while (p > l);
  return k - 1;
}
function gauss() {
  let u = 0; let v = 0;
  while (u === 0) u = rnd();
  while (v === 0) v = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
function weightedIndex(weights, total) {
  let r = rnd() * total;
  for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r <= 0) return i; }
  return weights.length - 1;
}
function cumulative(weights) {
  const out = new Float64Array(weights.length); let s = 0;
  for (let i = 0; i < weights.length; i++) { s += weights[i]; out[i] = s; }
  return out;
}
function drawCum(cum) {
  const r = rnd() * cum[cum.length - 1];
  let lo = 0; let hi = cum.length - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < r) lo = mid + 1; else hi = mid; }
  return lo;
}

// ---------- calendar ----------
const startDate = new Date(`${START}T00:00:00Z`);
const dayDate = (d) => new Date(startDate.getTime() + d * 86400000);
const monthOf = (d) => dayDate(d).getUTCMonth() + 1;
const dowOf = (d) => dayDate(d).getUTCDay();
const DOW_FACTOR = [1.24, 0.92, 0.95, 0.97, 0.95, 1.08, 1.31];
const MONTH_FACTOR = { 1: 1.02, 2: 0.9, 3: 0.98, 4: 0.97, 5: 1.0, 6: 0.97, 7: 1.05, 8: 1.08, 9: 0.96, 10: 0.98, 11: 0.99, 12: 1.24 };
const DAY_PB_LAUNCH = Math.round((Date.UTC(2025, 8, 1) - startDate.getTime()) / 86400000); // 2025-09-01
const DAY_COMPETITOR = Math.round((Date.UTC(2026, 3, 1) - startDate.getTime()) / 86400000); // 2026-04-01

// ---------- stores ----------
const STORE_DEFS = [
  ["関東", "東京都", "練馬高野台店", "食品スーパー", 2009], ["関東", "東京都", "三鷹駅南口店", "小型店", 2018],
  ["関東", "東京都", "府中けやき通り店", "食品スーパー", 2006], ["関東", "東京都", "町田成瀬店", "大型店", 2012],
  ["関東", "東京都", "葛西臨海店", "食品スーパー", 2015], ["関東", "神奈川県", "港北ニュータウン店", "大型店", 2004],
  ["関東", "神奈川県", "武蔵小杉店", "小型店", 2019], ["関東", "神奈川県", "藤沢辻堂店", "食品スーパー", 2010],
  ["関東", "神奈川県", "相模大野店", "食品スーパー", 2013], ["関東", "埼玉県", "浦和美園店", "大型店", 2014],
  ["関東", "埼玉県", "川越新河岸店", "食品スーパー", 2008], ["関東", "埼玉県", "所沢北野店", "食品スーパー", 2016],
  ["関東", "千葉県", "流山おおたかの森店", "食品スーパー", 2017], ["関東", "千葉県", "船橋習志野台店", "食品スーパー", 2007],
  ["東海", "愛知県", "名古屋八事店", "食品スーパー", 2011], ["東海", "愛知県", "豊田浄水店", "大型店", 2015],
  ["東海", "愛知県", "一宮今伊勢店", "食品スーパー", 2009], ["東海", "静岡県", "浜松佐鳴台店", "食品スーパー", 2012],
  ["東海", "静岡県", "静岡草薙店", "小型店", 2020], ["近畿", "大阪府", "吹田千里山店", "食品スーパー", 2010],
  ["近畿", "大阪府", "堺泉ヶ丘店", "食品スーパー", 2008], ["近畿", "大阪府", "枚方香里園店", "小型店", 2021],
  ["近畿", "兵庫県", "西宮北口店", "小型店", 2019], ["近畿", "京都府", "京都桂店", "小型店", 2022],
];
const FORMAT_BASE = { 食品スーパー: 1320, 大型店: 2150, 小型店: 640 };
const stores = STORE_DEFS.map(([area, pref, name, format, opened], i) => ({
  code: `S${String(101 + i).padStart(3, "0")}`,
  name: `はれのひマート ${name}`,
  area, pref, format, opened,
  sizeTsubo: format === "大型店" ? 1400 + Math.round(rnd() * 400) : format === "小型店" ? 180 + Math.round(rnd() * 120) : 520 + Math.round(rnd() * 260),
  base: FORMAT_BASE[format] * (0.85 + rnd() * 0.3),
}));

// ---------- category tree and items ----------
// [dept, major, middle, minor, demand, season, variants, brands]
// variants: [label, price]; brands: [brandName, maker, share]; "PB" = はれのひセレクト.
const PB = ["はれのひセレクト", "株式会社はれのひ", 0];
const SEASON = {
  flat: {}, summer: { 6: 1.25, 7: 1.7, 8: 1.85, 9: 1.3, 12: 0.65, 1: 0.6, 2: 0.65 },
  hot: { 6: 1.15, 7: 1.4, 8: 1.5, 9: 1.15, 12: 0.8, 1: 0.75, 2: 0.8 },
  winter: { 11: 1.6, 12: 2.1, 1: 2.3, 2: 1.8, 3: 1.2, 6: 0.45, 7: 0.35, 8: 0.35, 9: 0.5 },
  valentine: { 2: 2.4, 12: 1.3, 7: 0.7, 8: 0.65 },
  yearend: { 12: 1.8, 1: 1.3 },
};
const origin = (labels) => labels.map(([o, share]) => [o, "産地直送", share]);
const CATALOG = [
  // 青果
  ["青果", "野菜", "葉物野菜", "キャベツ", 1.3, "flat", [["1玉", 198], ["1/2カット", 118]], origin([["群馬県産", 0.5], ["愛知県産", 0.3], ["千葉県産", 0.2]])],
  ["青果", "野菜", "葉物野菜", "白菜", 0.7, "winter", [["1玉", 298], ["1/4カット", 128]], origin([["茨城県産", 0.6], ["長野県産", 0.4]])],
  ["青果", "野菜", "葉物野菜", "ほうれん草", 0.8, "winter", [["1束", 168]], origin([["埼玉県産", 0.5], ["群馬県産", 0.5]])],
  ["青果", "野菜", "葉物野菜", "長ねぎ", 0.9, "winter", [["2本", 158], ["3本束", 228]], origin([["埼玉県産", 0.6], ["千葉県産", 0.4]])],
  ["青果", "野菜", "根菜", "じゃがいも", 1.1, "flat", [["男爵 1袋", 248], ["メークイン 1袋", 258]], origin([["北海道産", 0.8], ["長崎県産", 0.2]])],
  ["青果", "野菜", "根菜", "にんじん", 1.0, "flat", [["3本袋", 168]], origin([["北海道産", 0.5], ["千葉県産", 0.5]])],
  ["青果", "野菜", "根菜", "玉ねぎ", 1.2, "flat", [["3個袋", 198], ["大玉 1個", 68]], origin([["北海道産", 0.7], ["淡路島産", 0.3]])],
  ["青果", "野菜", "根菜", "大根", 0.7, "winter", [["1本", 158], ["1/2カット", 98]], origin([["千葉県産", 0.5], ["神奈川県産", 0.5]])],
  ["青果", "野菜", "果菜", "トマト", 1.0, "hot", [["4個パック", 398], ["ミニトマト 200g", 298]], origin([["熊本県産", 0.5], ["愛知県産", 0.5]])],
  ["青果", "野菜", "果菜", "きゅうり", 0.9, "hot", [["3本袋", 198]], origin([["宮崎県産", 0.5], ["埼玉県産", 0.5]])],
  ["青果", "野菜", "果菜", "なす", 0.5, "hot", [["3本袋", 198]], origin([["高知県産", 0.6], ["群馬県産", 0.4]])],
  ["青果", "果物", "国産果物", "りんご", 0.6, "winter", [["ふじ 3個袋", 498], ["ふじ 1個", 178]], origin([["青森県産", 0.7], ["長野県産", 0.3]])],
  ["青果", "果物", "国産果物", "みかん", 0.6, "winter", [["1袋", 498], ["箱 2kg", 1280]], origin([["和歌山県産", 0.5], ["愛媛県産", 0.5]])],
  ["青果", "果物", "国産果物", "いちご", 0.4, "valentine", [["1パック", 598]], origin([["栃木県産", 0.6], ["福岡県産", 0.4]])],
  ["青果", "果物", "輸入果物", "バナナ", 1.3, "flat", [["1房", 198], ["高地栽培 1房", 298]], origin([["フィリピン産", 0.7], ["エクアドル産", 0.3]])],
  ["青果", "果物", "輸入果物", "キウイ", 0.3, "flat", [["3個パック", 298]], origin([["ニュージーランド産", 1]])],
  // 精肉
  ["精肉", "畜産", "豚肉", "豚こま切れ", 1.1, "flat", [["300g", 498], ["500g 徳用", 798]], origin([["国産", 0.6], ["カナダ産", 0.4]])],
  ["精肉", "畜産", "豚肉", "豚バラ薄切り", 0.8, "winter", [["200g", 458]], origin([["国産", 0.7], ["メキシコ産", 0.3]])],
  ["精肉", "畜産", "鶏肉", "鶏もも", 1.1, "flat", [["300g", 398], ["2枚 600g", 768]], origin([["国産若鶏", 0.8], ["ブラジル産", 0.2]])],
  ["精肉", "畜産", "鶏肉", "鶏むね", 0.8, "flat", [["400g", 348]], origin([["国産若鶏", 1]])],
  ["精肉", "畜産", "牛肉", "牛切り落とし", 0.6, "yearend", [["250g", 798], ["焼肉用 300g", 1280]], origin([["オーストラリア産", 0.6], ["国産", 0.4]])],
  ["精肉", "加工肉", "ハム・ベーコン", "ロースハム", 0.5, "yearend", [["4枚×3P", 358], ["贈答用 450g", 1980]], [["星乃", "星乃ハム", 0.5], ["ゆうげ", "ゆうげ食品", 0.3], PB]],
  ["精肉", "加工肉", "ハム・ベーコン", "ウインナー", 0.9, "flat", [["あらびき 2袋", 398], ["皮なし 1袋", 238]], [["星乃", "星乃ハム", 0.5], ["ゆうげ", "ゆうげ食品", 0.35], PB]],
  // 日配
  ["日配", "乳製品", "牛乳", "牛乳", 1.8, "flat", [["成分無調整牛乳 1000ml", 238], ["低脂肪牛乳 1000ml", 198], ["特濃牛乳 1000ml", 268], ["成分無調整牛乳 500ml", 148]], [["雪の丘", "雪の丘乳業", 0.45], ["まきば日和", "日和ファーム", 0.3], PB]],
  ["日配", "乳製品", "ヨーグルト", "プレーンヨーグルト", 1.0, "flat", [["400g", 198], ["生乳100% 400g", 238]], [["雪の丘", "雪の丘乳業", 0.55], ["まきば日和", "日和ファーム", 0.35], PB]],
  ["日配", "乳製品", "ヨーグルト", "フルーツヨーグルト", 0.7, "flat", [["ブルーベリー 4個パック", 168], ["アロエ 4個パック", 178]], [["雪の丘", "雪の丘乳業", 0.5], ["まきば日和", "日和ファーム", 0.5]]],
  ["日配", "乳製品", "チーズ", "スライスチーズ", 0.5, "flat", [["とろける 7枚", 298], ["チェダー 7枚", 318]], [["北斗", "北斗ミルク", 0.6], PB]],
  ["日配", "和日配", "豆腐", "豆腐", 1.4, "winter", [["絹ごし豆腐 300g", 88], ["木綿豆腐 300g", 88], ["充てん豆腐 3個パック", 128]], [["白川", "白川食品", 0.45], ["小糸屋", "小糸屋", 0.3], PB]],
  ["日配", "和日配", "納豆", "納豆", 1.3, "flat", [["小粒納豆 3P", 98], ["ひきわり納豆 3P", 98], ["大粒納豆 3P", 128]], [["大豆の里", "大豆の里", 0.5], ["小糸屋", "小糸屋", 0.3], PB]],
  ["日配", "和日配", "漬物", "福神漬", 0.25, "flat", [["120g", 158]], [["うまみ屋", "うまみ屋食品", 0.7], PB]],
  ["日配", "和日配", "漬物", "キムチ", 0.5, "winter", [["白菜キムチ 300g", 298]], [["うまみ屋", "うまみ屋食品", 0.6], PB]],
  ["日配", "洋日配", "パン", "食パン", 1.3, "flat", [["6枚切", 178], ["8枚切", 178], ["山型 4枚切", 238]], [["森のうた", "森のうた製パン", 0.5], ["朝霧", "朝霧ベーカリー", 0.3], PB]],
  ["日配", "洋日配", "パン", "菓子パン", 0.9, "flat", [["メロンパン", 138], ["あんぱん", 128], ["クリームパン", 138]], [["森のうた", "森のうた製パン", 0.55], ["朝霧", "朝霧ベーカリー", 0.45]]],
  ["日配", "洋日配", "デザート", "プリン", 0.6, "hot", [["3個パック", 198], ["焼きプリン", 158]], [["雪の丘", "雪の丘乳業", 0.6], PB]],
  ["日配", "卵", "鶏卵", "鶏卵", 1.4, "yearend", [["Mサイズ 10個", 268], ["赤玉 6個", 228]], [["こけこ農園", "こけこ農園", 0.5], PB]],
  // 惣菜
  ["惣菜", "米飯", "弁当", "弁当", 1.0, "flat", [["幕の内弁当", 498], ["のり弁当", 398], ["唐揚げ弁当", 458]], [["はれのひキッチン", "株式会社はれのひ", 1]]],
  ["惣菜", "米飯", "おにぎり", "おにぎり", 0.9, "flat", [["鮭", 138], ["梅", 128], ["ツナマヨ", 138]], [["はれのひキッチン", "株式会社はれのひ", 1]]],
  ["惣菜", "揚げ物", "揚げ物", "唐揚げ", 0.9, "flat", [["5個入", 398], ["大盛 10個入", 698]], [["はれのひキッチン", "株式会社はれのひ", 1]]],
  ["惣菜", "揚げ物", "揚げ物", "コロッケ", 0.6, "flat", [["牛肉コロッケ 3個", 298], ["かぼちゃコロッケ 3個", 278]], [["はれのひキッチン", "株式会社はれのひ", 1]]],
  ["惣菜", "サラダ・和惣菜", "サラダ", "ポテトサラダ", 0.6, "flat", [["200g", 258]], [["はれのひキッチン", "株式会社はれのひ", 1]]],
  ["惣菜", "サラダ・和惣菜", "和惣菜", "煮物", 0.4, "winter", [["筑前煮", 398], ["ひじき煮", 258]], [["はれのひキッチン", "株式会社はれのひ", 1]]],
  // 加工食品
  ["加工食品", "調味料", "基礎調味料", "醤油", 0.35, "yearend", [["濃口 1L", 298], ["減塩 750ml", 328]], [["みなもと", "みなもと醤油", 0.6], PB]],
  ["加工食品", "調味料", "基礎調味料", "味噌", 0.3, "winter", [["合わせ 750g", 398], ["減塩 650g", 418]], [["山吹", "山吹味噌", 0.6], PB]],
  ["加工食品", "調味料", "ドレッシング・マヨネーズ", "マヨネーズ", 0.35, "flat", [["450g", 298]], [["こはく", "こはく食品", 0.7], PB]],
  ["加工食品", "調味料", "ドレッシング・マヨネーズ", "ドレッシング", 0.35, "hot", [["ごま 380ml", 348], ["和風 380ml", 328]], [["こはく", "こはく食品", 0.65], PB]],
  ["加工食品", "調味料", "鍋つゆ", "鍋つゆ", 0.5, "winter", [["寄せ鍋 750g", 298], ["キムチ鍋 750g", 328], ["ごま豆乳鍋 750g", 328]], [["ほっこり鍋", "久遠フーズ", 0.6], PB]],
  ["加工食品", "即席食品", "カップ麺", "カップ麺", 0.9, "winter", [["しょうゆ", 168], ["シーフード", 168], ["カレー", 178]], [["天流", "天流麺業", 0.55], ["なごみ", "なごみ食品", 0.3], PB]],
  ["加工食品", "即席食品", "袋麺", "袋麺", 0.4, "winter", [["しょうゆ 5食", 398], ["みそ 5食", 398]], [["天流", "天流麺業", 0.6], PB]],
  ["加工食品", "即席食品", "カレー", "カレールー", 0.45, "flat", [["中辛 8皿", 248], ["甘口 8皿", 248], ["辛口 8皿", 248]], [["香彩", "香彩食品", 0.6], ["久遠", "久遠フーズ", 0.4]]],
  ["加工食品", "即席食品", "カレー", "レトルトカレー", 0.4, "flat", [["中辛 1人前", 158], ["バターチキン 1人前", 228]], [["香彩", "香彩食品", 0.5], PB]],
  ["加工食品", "即席食品", "パスタソース", "パスタソース", 0.3, "flat", [["ミートソース 2人前", 238], ["カルボナーラ 2人前", 258]], [["なごみ", "なごみ食品", 0.6], PB]],
  ["加工食品", "米・麺", "米", "米", 0.35, "flat", [["新潟県産コシヒカリ 5kg", 3480], ["北海道産ななつぼし 5kg", 2980], ["ブレンド米 5kg", 2580]], [["やまびこ米穀", "やまびこ米穀", 0.75], PB]],
  ["加工食品", "米・麺", "パスタ", "パスタ", 0.3, "flat", [["スパゲッティ 1.6mm 500g", 198]], [["なごみ", "なごみ食品", 0.6], PB]],
  ["加工食品", "冷凍食品", "冷凍食品", "冷凍餃子", 0.45, "flat", [["12個入", 248]], [["雪月", "雪月フローズン", 0.7], PB]],
  ["加工食品", "冷凍食品", "冷凍食品", "冷凍うどん", 0.4, "winter", [["5食入", 298]], [["雪月", "雪月フローズン", 0.6], PB]],
  // 菓子
  ["菓子", "スナック", "スナック", "ポテトチップス", 0.9, "flat", [["うすしお 60g", 138], ["のりしお 60g", 138], ["コンソメ 60g", 138]], [["こもれび", "こもれび製菓", 0.55], ["ひだまり", "ひだまり製菓", 0.3], PB]],
  ["菓子", "スナック", "スナック", "コーンスナック", 0.4, "flat", [["チーズ味 75g", 128]], [["ひだまり", "ひだまり製菓", 0.7], PB]],
  ["菓子", "チョコレート", "チョコレート", "チョコレート", 0.7, "valentine", [["ミルク 板", 128], ["ハイカカオ 箱", 238], ["アソート 袋", 398]], [["こもれび", "こもれび製菓", 0.5], ["ひだまり", "ひだまり製菓", 0.5]]],
  ["菓子", "米菓", "米菓", "せんべい", 0.4, "yearend", [["しょうゆ 12枚", 258], ["ざらめ 10枚", 258]], [["つむぎ堂", "つむぎ堂", 0.7], PB]],
  ["菓子", "冷菓", "アイス", "アイス", 0.8, "summer", [["バニラ カップ", 148], ["ソーダバー 6本箱", 398], ["抹茶 カップ", 168]], [["氷彩", "氷彩", 0.6], ["雪月", "雪月フローズン", 0.25], PB]],
  // 飲料
  ["飲料", "茶系", "茶系飲料", "緑茶", 1.0, "hot", [["2L", 178], ["525ml", 118]], [["青葉の茶", "青葉飲料", 0.6], PB]],
  ["飲料", "茶系", "茶系飲料", "麦茶", 0.6, "summer", [["2L", 158], ["ティーバッグ 52袋", 298]], [["青葉の茶", "青葉飲料", 0.55], PB]],
  ["飲料", "炭酸", "炭酸飲料", "炭酸飲料", 0.8, "summer", [["コーラ 1.5L", 198], ["サイダー 1.5L", 178], ["強炭酸水 500ml", 98]], [["スパークル", "天晴飲料", 0.6], PB]],
  ["飲料", "水", "ミネラルウォーター", "ミネラルウォーター", 0.7, "hot", [["2L", 98], ["2L×6本", 498]], [["清流の水", "清流ウォーター", 0.55], PB]],
  ["飲料", "コーヒー", "コーヒー", "コーヒー", 0.6, "winter", [["インスタント 80g", 498], ["ボトル 無糖 900ml", 168]], [["薫", "薫珈琲", 0.65], PB]],
  // 酒類
  ["酒類", "ビール類", "ビール類", "ビール", 0.8, "hot", [["350ml×6缶", 1298], ["500ml", 288]], [["つばさ", "つばさビール", 0.6], ["白峰", "白峰酒造", 0.4]]],
  ["酒類", "ビール類", "ビール類", "新ジャンル", 0.6, "hot", [["350ml×6缶", 798]], [["つばさ", "つばさビール", 0.55], PB]],
  ["酒類", "チューハイ", "チューハイ", "チューハイ", 0.7, "summer", [["レモン 350ml", 138], ["グレープフルーツ 350ml", 138], ["レモン 350ml×6缶", 798]], [["果実工房", "果実工房", 0.6], PB]],
  ["酒類", "日本酒・ワイン", "日本酒", "日本酒", 0.2, "yearend", [["純米 720ml", 1180], ["パック 2L", 1380]], [["白峰", "白峰酒造", 1]]],
  // 日用品
  ["日用品", "洗剤", "洗剤", "衣料用洗剤", 0.3, "flat", [["詰替 900g", 398], ["本体 850g", 498]], [["なでしこ", "なでしこケミカル", 0.6], PB]],
  ["日用品", "洗剤", "洗剤", "食器用洗剤", 0.25, "flat", [["詰替 770ml", 248]], [["なでしこ", "なでしこケミカル", 0.6], PB]],
  ["日用品", "紙製品", "紙製品", "ティッシュ", 0.3, "flat", [["5箱パック", 328]], [["ふわり", "ふわり製紙", 0.55], PB]],
  ["日用品", "紙製品", "紙製品", "トイレットペーパー", 0.3, "flat", [["12ロール ダブル", 498]], [["ふわり", "ふわり製紙", 0.55], PB]],
  ["日用品", "オーラルケア", "オーラルケア", "歯磨き粉", 0.2, "flat", [["120g", 248]], [["しらかば", "白樺ライフ", 0.7], PB]],
];

const depts = []; const majors = []; const middles = []; const minors = [];
const idx = (list, key, make) => { let i = list.findIndex((x) => x.key === key); if (i < 0) { list.push(make(list.length)); i = list.length - 1; } return i; };
const items = [];
const minorItems = [];
let janSeq = 0;
for (const [dept, major, middle, minor, demand, season, variants, brands] of CATALOG) {
  const d = idx(depts, dept, (n) => ({ key: dept, code: `D${n + 1}`, name: dept }));
  const mj = idx(majors, `${dept}/${major}`, (n) => ({ key: `${dept}/${major}`, code: `${depts[d].code}${String(n + 1).padStart(2, "0")}`, name: major, dept: d }));
  const md = idx(middles, `${dept}/${major}/${middle}`, (n) => ({ key: `${dept}/${major}/${middle}`, code: `${majors[mj].code}${String(n + 1).padStart(2, "0")}`, name: middle, major: mj }));
  const mi = minors.length;
  minors.push({ key: `${middle}/${minor}`, code: `${middles[md].code}${String(mi + 1).padStart(3, "0")}`, name: minor, middle: md, demand, season });
  const list = [];
  const brandShares = brands.map((b) => (b[2] > 0 ? b[2] : 0.22));
  brands.forEach(([brand, maker], bi) => {
    variants.forEach(([label, price], vi) => {
      const isPb = brand === PB[0];
      const name = label.includes(minor) ? `${brand} ${label}` : `${brand} ${minor} ${label}`;
      const p = Math.max(48, Math.round((isPb ? price * 0.82 : price) * (0.96 + rnd() * 0.08) / 10) * 10 - 2);
      janSeq++;
      const jan = makeJan(janSeq);
      const pbYogurtLaunch = isPb && minor === "プレーンヨーグルト";
      list.push(items.length);
      items.push({
        code: jan, name, minor: mi, brand, maker, price: p, pb: isPb,
        pop: brandShares[bi] * (vi === 0 ? 1 : 0.55 / vi) * (0.8 + rnd() * 0.4),
        from: pbYogurtLaunch ? DAY_PB_LAUNCH : 0,
      });
    });
  });
  minorItems.push(list);
}
function makeJan(n) {
  // Fictional 13-digit codes with a valid check digit; prefix 2 is for in-store use.
  const body = `2${String(10000000000 + n * 7919).slice(-11)}`;
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(body[i]) * (i % 2 === 0 ? 1 : 3);
  return body + ((10 - (sum % 10)) % 10);
}
const minorByName = new Map(minors.map((m, i) => [m.name, i]));
const M = (name) => { const v = minorByName.get(name); if (v === undefined) throw new Error(`unknown minor ${name}`); return v; };

// ---------- members ----------
const AGES = ["10代", "20代", "30代", "40代", "50代", "60代", "70代以上"];
const AGE_W = [0.03, 0.1, 0.18, 0.22, 0.2, 0.16, 0.11];
const storeCum = cumulative(stores.map((s) => s.base));
const members = [];
for (let i = 0; i < SAMPLE_MEMBERS; i++) {
  const female = chance(0.6);
  const age = weightedIndex(AGE_W, 1);
  const joinDay = chance(0.7) ? 0 : Math.floor(rnd() * (DAYS - 30));
  const lapseDay = chance(0.22) ? joinDay + 60 + Math.floor(rnd() * (DAYS - joinDay)) : DAYS + 1;
  const activity = Math.exp(gauss() * 0.9) * (age >= 5 ? 1.25 : 1);
  members.push({
    gender: female ? "女性" : "男性", age, home: drawCum(storeCum),
    activity, joinDay, lapseDay,
    yogurtBrand: null,
    // Older, frequent shoppers are the ones who move to the new PB yogurt.
    switched: chance(0.18 + (age >= 4 ? 0.22 : 0) + (activity > 1.4 ? 0.18 : 0)),
  });
}
const homeMembers = stores.map(() => []);
members.forEach((m, i) => homeMembers[m.home].push(i));
const homeCum = homeMembers.map((list) => cumulative(list.map((i) => members[i].activity)));
const allCum = cumulative(members.map((m) => m.activity));

// ---------- shopping missions ----------
const missions = [
  { name: "夕食", w: 0.44, hours: [16, 17, 18, 19], parts: () => [
      ...Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => pick(["キャベツ", "玉ねぎ", "にんじん", "じゃがいも", "トマト", "きゅうり", "なす", "長ねぎ", "ほうれん草", "大根"])),
      ...(chance(0.62) ? [pick(["豚こま切れ", "鶏もも", "鶏むね", "豚バラ薄切り", "牛切り落とし"])] : []),
      ...(chance(0.35) ? [pick(["豆腐", "納豆"])] : []), ...(chance(0.3) ? [pick(["醤油", "味噌", "マヨネーズ", "ドレッシング", "冷凍餃子", "レトルトカレー"])] : []),
    ] },
  { name: "朝食", w: 0.22, hours: [8, 9, 10, 18, 19, 20], parts: () => [
      ...(chance(0.75) ? ["牛乳"] : []), ...(chance(0.6) ? ["食パン"] : []), ...(chance(0.4) ? ["プレーンヨーグルト"] : []),
      ...(chance(0.35) ? ["鶏卵"] : []), ...(chance(0.3) ? ["バナナ"] : []), ...(chance(0.2) ? ["ウインナー"] : []),
    ] },
  { name: "和朝食", w: 0.1, hours: [9, 10, 17, 18], parts: () => ["豆腐", ...(chance(0.82) ? ["納豆"] : []), ...(chance(0.3) ? ["長ねぎ"] : []), ...(chance(0.2) ? ["鶏卵"] : [])] },
  { name: "カレー", w: 0.05, hours: [15, 16, 17, 18], parts: () => ["カレールー", "じゃがいも", "にんじん", "玉ねぎ", ...(chance(0.6) ? [pick(["豚こま切れ", "牛切り落とし", "鶏もも"])] : []), ...(chance(0.45) ? ["福神漬"] : [])] },
  { name: "鍋", w: 0.06, season: "winter", hours: [16, 17, 18], parts: () => ["鍋つゆ", "白菜", ...(chance(0.7) ? ["豆腐"] : []), ...(chance(0.6) ? ["長ねぎ"] : []), ...(chance(0.55) ? [pick(["鶏もも", "豚バラ薄切り"])] : []), ...(chance(0.25) ? ["キムチ"] : [])] },
  { name: "晩酌", w: 0.11, hours: [18, 19, 20, 21], parts: () => [pick(["ビール", "新ジャンル", "チューハイ", "チューハイ"]), ...(chance(0.55) ? [pick(["ポテトチップス", "唐揚げ", "コーンスナック"])] : []), ...(chance(0.25) ? ["枝豆"].filter(() => false) : [])] },
  { name: "おやつ", w: 0.13, hours: [13, 14, 15, 16, 20], parts: () => [pick(["チョコレート", "ポテトチップス", "せんべい", "アイス", "プリン", "菓子パン"]), ...(chance(0.4) ? [pick(["炭酸飲料", "緑茶", "コーヒー"])] : [])] },
  { name: "昼食", w: 0.12, hours: [11, 12, 13], parts: () => [pick(["弁当", "おにぎり", "おにぎり", "菓子パン", "カップ麺"]), ...(chance(0.6) ? [pick(["緑茶", "麦茶", "ミネラルウォーター"])] : [])] },
  { name: "パスタ", w: 0.03, hours: [16, 17, 18], parts: () => ["パスタ", "パスタソース", ...(chance(0.3) ? ["スライスチーズ"] : [])] },
  { name: "日用品補充", w: 0.05, hours: [10, 11, 14, 15], parts: () => [pick(["衣料用洗剤", "食器用洗剤", "ティッシュ", "トイレットペーパー", "歯磨き粉"]), ...(chance(0.3) ? [pick(["ティッシュ", "トイレットペーパー"])] : [])] },
  { name: "まとめ買い", w: 0.06, hours: [10, 11, 14, 15, 16], parts: () => [pick(["米", "ミネラルウォーター", "冷凍餃子", "冷凍うどん", "袋麺"]), pick(["牛乳", "鶏卵", "食パン"]), pick(["豚こま切れ", "鶏もも"]), pick(["キャベツ", "玉ねぎ", "にんじん"])] },
  { name: "惣菜", w: 0.07, hours: [17, 18, 19], parts: () => [pick(["唐揚げ", "コロッケ", "ポテトサラダ", "煮物", "弁当"]), ...(chance(0.4) ? [pick(["ポテトサラダ", "コロッケ", "煮物"])] : [])] },
];
const minorSeason = (mi, month) => SEASON[minors[mi].season]?.[month] ?? 1;

// Demographic tilt: which missions each segment does more often.
function missionTilt(member, mission, day, hour) {
  if (!member) return mission.name === "昼食" || mission.name === "晩酌" ? 1.2 : 1;
  const { gender, age } = member;
  let t = 1;
  if (mission.name === "晩酌") t *= gender === "男性" ? 1.9 : 0.75, t *= age >= 3 && age <= 5 ? 1.4 : 1;
  if (mission.name === "おやつ") t *= age <= 2 ? 1.7 : age >= 5 ? 0.8 : 1;
  if (mission.name === "朝食") t *= gender === "女性" ? 1.15 : 0.9;
  if (mission.name === "和朝食") t *= age >= 4 ? 1.5 : 0.8;
  if (mission.name === "惣菜") {
    t *= age >= 5 ? 1.25 : 1;
    if (gender === "女性" && (age === 2 || age === 3)) t *= 2.4; // 30-40代女性の惣菜
    const weekday = dowOf(day) >= 1 && dowOf(day) <= 5;
    if (weekday && hour >= 17 && hour <= 19) t *= 1 + 2.0 * (day / DAYS); // 平日夕方の惣菜が伸びている
  }
  if (mission.name === "まとめ買い") t *= age >= 3 && age <= 4 ? 1.3 : 1;
  return t;
}

function pickItem(mi, day, member) {
  const list = minorItems[mi];
  const minor = minors[mi];
  if (minor.name === "プレーンヨーグルト" && member) {
    // Members keep a preferred brand; after the PB launch, some switch to it.
    if (member.yogurtBrand === null) {
      const premium = member.gender === "女性" && (member.age === 2 || member.age === 3) ? 0.55 : member.age <= 1 ? 0.4 : 0.25;
      member.yogurtBrand = chance(premium) ? "まきば日和" : "雪の丘";
    }
    let brand = member.yogurtBrand;
    if (day >= DAY_PB_LAUNCH && member.switched && brand === "雪の丘") brand = chance(0.85) ? "はれのひセレクト" : "雪の丘";
    if (day >= DAY_PB_LAUNCH && member.switched && brand === "まきば日和") brand = chance(0.25) ? "はれのひセレクト" : "まきば日和";
    if (chance(0.85)) {
      const cand = list.filter((i) => items[i].brand === brand && items[i].from <= day);
      if (cand.length) return cand[Math.floor(rnd() * cand.length)];
    }
  }
  const avail = list.filter((i) => items[i].from <= day);
  const w = avail.map((i) => items[i].pop * (items[i].pb && day >= DAY_PB_LAUNCH && minor.name === "プレーンヨーグルト" ? 1.6 : 1) * brandTilt(member, items[i]));
  return avail[weightedIndex(w, w.reduce((a, b) => a + b, 0))];
}

// Who prefers which brand, so brand profiling has something to find.
function brandTilt(member, item) {
  if (!member) return 1;
  const { gender, age, activity } = member;
  let t = 1;
  if (item.pb) t *= (age >= 4 ? 1.35 : age <= 1 ? 0.7 : 1) * (activity > 1.4 ? 1.3 : 1);
  if (item.brand === "まきば日和" || item.brand === "朝霧") t *= gender === "女性" && age >= 2 && age <= 3 ? 1.7 : 1;
  if (item.brand === "白峰") t *= gender === "男性" && age >= 4 ? 1.9 : 0.8;
  if (item.brand === "つばさ") t *= age <= 3 ? 1.25 : 1;
  if (item.brand === "こもれび") t *= age <= 1 ? 1.6 : 1;
  if (item.brand === "ひだまり") t *= age >= 3 ? 1.3 : 0.8;
  if (item.brand === "天流") t *= gender === "男性" ? 1.4 : 0.85;
  if (item.brand === "なごみ") t *= gender === "女性" ? 1.3 : 0.9;
  return t;
}

// Background demand for items that no mission covers.
const baseMinorW = minors.map((m) => m.demand);

// ---------- simulate ----------
const rDay = []; const rStore = []; const rMember = []; const rHour = []; const rStart = [0];
const lItem = []; const lQty = []; const lAmount = [];
const missionW = missions.map((m) => m.w);
for (let day = 0; day < DAYS; day++) {
  const month = monthOf(day); const dow = dowOf(day);
  const trend = 1 + 0.045 * (day / 365);
  for (let s = 0; s < stores.length; s++) {
    const st = stores[s];
    let lambda = (st.base / WEIGHT) * DOW_FACTOR[dow] * MONTH_FACTOR[month] * trend;
    if (st.area === "近畿" && st.format === "小型店" && day >= DAY_COMPETITOR) lambda *= 0.78; // 近隣に競合が出店
    if (month === 12 && dayDate(day).getUTCDate() >= 28) lambda *= 1.35;
    const n = poisson(lambda);
    for (let r = 0; r < n; r++) {
      let memberIdx = 0; let member = null;
      if (chance(0.6)) {
        const fromHome = chance(0.86) && homeMembers[s].length;
        for (let tries = 0; tries < 4 && !member; tries++) {
          const mIdx = fromHome ? homeMembers[s][drawCum(homeCum[s])] : drawCum(allCum);
          const cand = members[mIdx];
          if (day >= cand.joinDay && day < cand.lapseDay) { member = cand; memberIdx = mIdx + 1; }
        }
      }
      // pick 1-2 missions, tilted by who is shopping and the season
      const nMissions = chance(0.5) ? 1 : chance(0.7) ? 2 : 3;
      const chosen = new Set();
      let hour = 0;
      for (let k = 0; k < nMissions; k++) {
        const w = missions.map((ms, i) => {
          let x = missionW[i];
          if (ms.season) x *= SEASON[ms.season][month] ?? 1;
          return x;
        });
        const tmpHour = 9 + Math.floor(rnd() * 12);
        const tilted = w.map((x, i) => x * missionTilt(member, missions[i], day, tmpHour));
        const mi = weightedIndex(tilted, tilted.reduce((a, b) => a + b, 0));
        chosen.add(mi);
        if (k === 0) hour = pick(missions[mi].hours);
      }
      const basket = [];
      for (const mi of chosen) for (const minorName of missions[mi].parts()) basket.push(M(minorName));
      const extra = chance(0.8) ? 1 + poisson(2.1) : 0;
      for (let e = 0; e < extra; e++) {
        const w = baseMinorW.map((x, i) => x * minorSeason(i, month));
        basket.push(weightedIndex(w, w.reduce((a, b) => a + b, 0)));
      }
      const seen = new Set();
      for (const mi of basket) {
        if (seen.has(mi)) continue; seen.add(mi);
        if (rnd() > Math.min(1, minorSeason(mi, month) * 0.92)) continue;
        const it = pickItem(mi, day, member);
        const item = items[it];
        const qty = item.price < 200 && chance(0.28) ? 2 + (chance(0.25) ? 1 : 0) : 1;
        const disc = !item.pb && chance(0.08) ? (chance(0.6) ? 0.9 : 0.8) : 1;
        lItem.push(it); lQty.push(qty); lAmount.push(Math.min(65535, Math.round(item.price * qty * disc)));
      }
      if (lItem.length === rStart[rStart.length - 1]) continue; // nothing survived the season filter
      rDay.push(day); rStore.push(s); rMember.push(memberIdx); rHour.push(hour); rStart.push(lItem.length);
    }
  }
}

// ---------- member ranks from the last 12 months of spend ----------
const spend = new Float64Array(members.length);
for (let r = 0; r < rDay.length; r++) {
  if (!rMember[r] || rDay[r] < DAYS - 365) continue;
  for (let l = rStart[r]; l < rStart[r + 1]; l++) spend[rMember[r] - 1] += lAmount[l];
}
const sorted = [...spend].map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]);
const RANKS = ["プラチナ", "ゴールド", "シルバー", "レギュラー"];
const rank = new Array(members.length);
sorted.forEach(([, i], pos) => {
  const q = pos / members.length;
  rank[i] = q < 0.04 ? 0 : q < 0.15 ? 1 : q < 0.4 ? 2 : 3;
});

// ---------- write ----------
mkdirSync("public/data", { recursive: true });
const N = rDay.length; const L = lItem.length;
const parts = [
  new Uint16Array(rDay), new Uint8Array(rStore), new Uint16Array(rMember), new Uint8Array(rHour), new Uint32Array(rStart),
  new Uint16Array(lItem), new Uint8Array(lQty), new Uint16Array(lAmount),
];
const layout = []; let offset = 0;
for (const p of parts) { offset = Math.ceil(offset / 4) * 4; layout.push(offset); offset += p.byteLength; }
const buf = Buffer.alloc(offset);
parts.forEach((p, i) => Buffer.from(p.buffer, p.byteOffset, p.byteLength).copy(buf, layout[i]));
writeFileSync("public/data/tx.bin", buf);

const masters = {
  meta: { name: "ShelfSight sample", start: START, days: DAYS, weight: WEIGHT, receipts: N, lines: L, layout,
          notes: "Synthetic data. はれのひマート and all makers/brands are fictional. Each sampled receipt/member stands for `weight` real ones.",
          pbLaunch: dayDate(DAY_PB_LAUNCH).toISOString().slice(0, 10), competitorOpen: dayDate(DAY_COMPETITOR).toISOString().slice(0, 10) },
  stores: stores.map(({ base, ...s }) => s),
  depts: depts.map(({ key, ...d }) => d),
  majors: majors.map(({ key, ...d }) => d),
  middles: middles.map(({ key, ...d }) => d),
  minors: minors.map(({ key, demand, season, ...d }) => d),
  items: items.map(({ pop, ...it }) => it),
  members: { gender: members.map((m) => (m.gender === "女性" ? 1 : 0)), age: members.map((m) => m.age), rank, home: members.map((m) => m.home), join: members.map((m) => m.joinDay) },
  dims: { ages: AGES, ranks: RANKS, genders: ["男性", "女性"] },
};
writeFileSync("public/data/masters.json", JSON.stringify(masters));
console.log(`stores=${stores.length} items=${items.length} members=${members.length} receipts=${N} lines=${L} tx.bin=${(buf.length / 1e6).toFixed(2)}MB`);
