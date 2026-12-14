# PDF 成果物

`npm run pdf`（または `npm run all`）を実行すると、このフォルダの PDF が最新の内容で上書きされる。手で置いたり編集したりしない（`draffia-regh.pdf` だけは例外で、作り直されない。下の表を参照）。

| ファイル | 内容 | 元のテンプレート |
|---|---|---|
| `draffia-battle.pdf` | 対戦向けの資料（A4縦4枚）。1枚目：専用技・主要所見・対策、2枚目：特性とタイプ・すばやさ・習得技の評価・与／被ダメージ・持ち物、3枚目：シングル・ダブルの型と相手（21位以下、タスキ型との比較、要注意の相手、相性のよい味方）、4枚目：輪舞の相棒（イーブイ系9体）・味方撃ちのじゃくてんほけん・試作構築6つ・予測 | `templates/a4.html`（`scripts/a4.js`） |
| `draffia-guide.pdf` | しょうかいガイド（A4縦2枚）。対戦に詳しくない人向けの「こういうポケモンです」 | `templates/guide.html`（`scripts/guide.js`） |
| `draffia-battle-guide.pdf` | バトルガイド（A4縦2枚）。しょうかいガイドの続きの、対戦に詳しくない人向けのバトル特集。専用技・2つの特性・ダブルの相棒・3つの戦い方・注目わざ・テラスタル | `templates/battle-guide.html`（`scripts/battle-guide.js`） |
| `draffia-if-no-rondo.pdf` | ロンドのない世界線（A4縦2枚）。専用技ドラゴニックロンドを覚えなかったら、という仮定の考察。評価・対面・技の評価・型をロンドありと比べる | `templates/ifworld.html`（`scripts/ifworld.js`） |
| `draffia-regh.pdf` | レギュレーションH 考察（A4縦3枚）。禁止級・準伝説・パラドックスのないシーズン25の環境で、仕様 v9 のドラフィアを本編と同じ基準で見直す。評価・シングル／ダブル上位20体・型・試作構築 | なし。2026-12-15 時点の固定の資料で、`dist/draffia-regh.html`（数値を埋め込んだ手書きの HTML）から作った。`npm run pdf` では作り直されない |

印刷前のHTML（`dist/draffia-a4.html`・`dist/draffia-guide.html`・`dist/draffia-if.html`・`dist/draffia-battle-guide.html`）は確認用の中間ファイル。

`draffia-battle.pdf`（A4資料）と `draffia-battle-guide.pdf`（バトルガイド）は別物。
