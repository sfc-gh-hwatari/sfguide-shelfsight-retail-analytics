# ShelfSight：ID-POS 分析の例（Snowflake）

**レシートの1行から、売場の次の一手を。**

架空のスーパー「はれのひマート」（24店舗）の合成 ID-POS データを使った、小売向け分析アプリの例です。ABC分析、顧客属性、トレンド、バスケット分析、ブランドのプロファイリングとスイッチング、日本語での質問（Ask ShelfSight）を、ひとつの画面で試せます。

- **パックの説明ページ**: https://sfc-gh-hwatari.github.io/sfguide-shelfsight-retail-analytics/
- **ブラウザで試す（アカウント不要）**: https://sfc-gh-hwatari.github.io/sfguide-shelfsight-retail-analytics/try/

![ShelfSight の概況画面](docs/images/overview.jpg)

> **合成データ・説明用のロジックです。** 「はれのひマート」とメーカー、ブランド、会員、数値はすべてこのリポジトリで生成した架空のものです。実在の企業、店舗、人物とは関係ありません。Snowflake の公式製品ではなく、Snowflake サポートの対象外です。

## 画面

| 画面 | パス | できること |
| --- | --- | --- |
| 概況 | `/` | 最新月の KPI（売上・レシート数・客単価・販売点数・会員比率・PB 比率）、24か月の推移、部門構成、注目ポイント |
| 分析条件 | `/analysis/conditions` | 期間（比較期間つき）、店舗（エリア・業態・店舗）、商品（部門〜小分類）、顧客（性別・年代・ランク）を5ステップで設定。条件は保存できます |
| ABC分析 | `/analysis/abc` | 商品・カテゴリ・店舗・エリア別のパレート図と ABC ランク。CSV 出力 |
| 顧客属性 | `/analysis/attributes` | 性年代、エリア、曜日・時間帯、購入頻度とセグメント（ライト・ミドル・ヘビー） |
| トレンド | `/analysis/trend` | 月・週・日の推移、部門〜商品の系列、比較期間との重ね合わせ |
| バスケット | `/analysis/basket` | 基準のカテゴリや商品と一緒に買われるもの（支持度・信頼度・リフト）、カテゴリ間リフトのヒートマップ |
| プロファイリング | `/brand/profiling` | ブランド購入者の性別・年代・ランク・エリアを、カテゴリ購入者と比べた指数で表示 |
| スイッチング | `/brand/switching` | 2期間の主購入ブランドの移動（フロー図とマトリクス）、ブランド別の純増 |
| Ask ShelfSight | `/ask` | 日本語の質問に、要約・表・グラフ・SQL で回答 |

分析条件は、ABC、顧客属性、トレンド、バスケット、ブランドの各画面に共通で反映されます（バスケット分析では、併売相手が条件で消えないように商品条件だけは使いません）。

## ローカルで動かす

Node.js 20 以降が必要です。

```bash
git clone https://github.com/sfc-gh-hwatari/sfguide-shelfsight-retail-analytics
cd sfguide-shelfsight-retail-analytics
npm install
npm run dev        # http://localhost:3000
```

合成データ（`public/data/`）はリポジトリに含まれています。作り直す場合は次のとおりです。

```bash
npm run generate-data   # public/data/masters.json と tx.bin を再生成（固定シードなので結果は毎回同じ）
npm run check-data      # 件数・客単価・仕込んだ傾向が出ているかを表示
```

## しくみ

- **サンプルモード（公開中）**: Next.js（App Router）のクライアント画面だけで動きます。合成データを列形式のバイナリ（約2.9MB）にまとめ、集計はすべてブラウザ内の `lib/sample-engine.ts` で行います。サーバーや Snowflake への通信はありません。
- **データの入口は1か所**: 画面は `lib/source.ts` のフック経由でだけデータを取ります。Live モードを追加するときは、同じ形の結果を Snowflake から返す実装を足します。
- **Ask ShelfSight**: サンプルモードの回答文は事前に用意したもので、画面に「サンプル回答（事前に用意）」と表示します。回答の数値は毎回エンジンで計算するので、ほかの画面の数値と一致します。表示する SQL は、Live モードで想定するスキーマ（`SHELFSIGHT_DB.RETAIL` の RECEIPTS、RECEIPT_LINES、ITEMS、STORES、MEMBERS）向けの例です。回答までの段階表示（4〜8秒）は、Live モードの処理の流れを再現したものです。

### Live モード（準備中）

Snowflake 上で同じ画面を動かす Live モードは、次の機能を使う設計で準備中です。このリポジトリにはまだ含まれていません。

- セマンティックビュー `SHELFSIGHT_SV`（売上、客単価、リピート率、リフトなどの定義を一元管理）
- Cortex Analyst（日本語の質問を SQL に変換。よく使う質問は検証済みクエリで固定）
- Cortex Agents（質問の計画と回答の作成）

## 合成データ

`scripts/generate-data.mjs` が、固定シードで次のデータを作ります。

| 項目 | 内容 |
| --- | --- |
| 期間 | 2024-11-01 〜 2026-10-31（730日） |
| 店舗 | 24店舗（関東14・東海5・近畿5）。業態は食品スーパー・大型店・小型店 |
| 商品 | 301 SKU。部門 → 大分類 → 中分類 → 小分類の4階層。架空のメーカーと PB「はれのひセレクト」。JAN は先頭が 2 の架空コード |
| 会員 | サンプル 6,000人（性別・年代・よく使う店舗・入会日）。ランクは直近1年の購入額で判定 |
| レシート | サンプル 約7.7万件・明細 約42万行 |

**拡大推計**: サンプルの1レシート・1会員は、実データの 320 件・320 人を表します（`masters.json` の `meta.weight`）。売上や人数などの合計は 320 倍して表示し、構成比・リフト・リピート率などの比率はそのまま使います。そのため画面上はおよそ「会員 192万人・2年間のレシート 2,470万件」の規模になります。

**買い物の作り方**: レシートごとに「夕食」「朝食」「カレー」「鍋」「晩酌」「おやつ」「まとめ買い」などの買い物目的を1〜3個選び、その目的に合う商品を入れます。カレールーとじゃがいも、豆腐と納豆のような同時購入はここから生まれます。季節（夏のアイス、冬の鍋、2月のチョコ、年末）、曜日、時間帯、緩やかな成長も入れています。

**仕込んである傾向**（画面で確かめられます）:

1. 2025年9月に PB プレーンヨーグルトを発売。主に NB「雪の丘」から切り替わり、直近半年の金額シェアは約27%。50〜60代と上位ランクの会員に強い（スイッチング・プロファイリング）
2. 2026年4月から、近畿の小型店（3店）で客数が約2割減少（ABC分析の店舗別、Ask のエリア比較）
3. 豆腐と鍋つゆ・白菜・納豆、カレールーと根菜などの同時購入（バスケット）
4. 平日17〜19時の惣菜購入の伸び。惣菜は30〜40代女性の比率が高い（顧客属性。商品条件を「惣菜」にすると分かります）
5. 夏の冷菓・炭酸、冬の鍋材料などの季節性（トレンド）

## GitHub Pages への公開

```bash
npm run build:example   # 静的書き出し（basePath=/sfguide-shelfsight-retail-analytics/try）→ docs/try
npm run capture         # 画面のスクリーンショットを docs/images に保存（BASE_URL で対象を指定）
node scripts/check-ask.mjs      # Ask の全質問を実行し、回答文と表を表示（文面と数値の確認用）
node scripts/check-figures.mjs  # 説明ページに載せている数値を画面から読み取って表示
```

`docs/` を GitHub Pages（main ブランチの `/docs`）で公開すると、`docs/index.html` が説明ページ、`docs/try/` がブラウザで試せる例になります。手元で確認するときは、`docs` を `sfguide-shelfsight-retail-analytics` という名前でたどれるディレクトリから配信してください（例: 空のディレクトリに `docs` へのシンボリックリンクを作り、そこで `python3 -m http.server 4173`）。

## ディレクトリ構成

```
app/                画面（App Router）
components/         共通部品（サイドバー、条件バー、KPI カードなど）
lib/sample-engine.ts  ブラウザ内の集計エンジン
lib/source.ts       画面がデータを取る唯一の入口
lib/ask.ts          Ask ShelfSight の用意済み回答（数値はエンジンで計算）
public/data/        合成データ（masters.json, tx.bin）
scripts/            データ生成・確認、静的書き出し、スクリーンショット
docs/               GitHub Pages（説明ページと書き出した例）
```

## ライセンス

[Apache License 2.0](LICENSE)

これは説明用の例で、現状のまま提供します。本番で使う前に必ず確認・テストしてください。
