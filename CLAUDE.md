# CLAUDE.md　次回の作業メモ

このリポジトリは、依頼者が設計したオリジナルポケモン「ドラフィア」の対戦考察レポートを作る作業場。
最初の版は 2026-11-03 に作成し、claude.ai のアーティファクトとして公開した。
同日にロンドの仕様をv2へ改訂（スキン版の優先度+2、ブイズへの上昇をA・C・Sに拡大）、続けてv3（音技→踊り技、非接触を明記）。2026-11-05 に v4（スキン版のロンドを物理技に統一、「AとCの高い方」を削除）、続けて v5（いかく版で後続を上げる条件「相手より遅いとき」を削除）。2026-12-13 に v6（特性を消されたり変えられたりしてもロンドは元の特性の分岐のまま。スキン版の上昇条件を「攻撃が成功したとき」とし、みがわりに当たっても上がる）。2026-12-14 に v7（仕様の穴8点を決定：味方を撃っても上がる、ドラフィア以外が使うと失敗、控えがいなければ上昇だけ、味方のまもる中でも届く、イーブイ自身を含む、ばけのかわでも上がる、単体攻撃、拘束から逃げられる。ものまねハーブを対策に追加）。同日に REV.8（仕様は v7 のまま、Gemini のレビューを受けて考察を見直し：§2.1 の判定基準をそろえて6体を改め、シングルの総合評価を B+ に、S-5 タスキ型を追加、D-2 を書き直し）。仕様の正は `spec/draffia.md` の最新節。

## 依頼者について

- 返答は敬語（です・ます）。
- レポート本文は「である調」。ラボ風・遊び心あり（研究員メモ、受理スタンプ、表紙の標本写真）。
- ページ・PDFの紙面（画像の alt も含む）に制作の内幕を書かない。「依頼者提供」「原文のまま」「依頼者確認済み」「〜を押すと移動する」のような、出どころ・確認状況・操作説明の注記は入れない（依頼者の指示）。こうした情報は spec/ や notes/ に書く。
- 本文は現行の仕様だけで完結する書き方にする。「〜になったため」「v1より〜」のような版どうしの比較は、§0 冒頭の改訂記録にだけ書く（依頼者の指示）。§1.7 の前提にも「v2で明記」などの版の注記は付けない。
- 章はタブ切り替え（ハッシュ：abstract / specimen / singles / doubles / training / teams / lab / forecast / archive）。
- §8 記録庫（archive）は依頼者が書いた物語・記録を載せる章。原文は `spec/lore.md` で、`build.js` の `archive()` が種類ごとの見せ方（年表の日記、調査報告、日記帳、手記、カルテ、絵本）で組み立てる。本文は依頼者の原文のまま、勝手に直さない。資料を足すときは lore.md に `## 種類 | 題 | 添え書き` で追記する。
- 依頼者は性能を調整しながら考察を回したい。作り直しではなく差分更新を優先する。

## 公開先

- アーティファクト：https://claude.ai/artifact/CrWJSfd9tuna8bhrywcEku（非公開、所有者は依頼者）
- 更新するときは Artifact ツールで先に `action: "read"` してから、`url` を指定して `dist/draffia.html` を publish する。`url` なしで publish すると別のアーティファクトになる。
- タイトル「ドラフィア徹底考察レポート」、アイコン `report` は変えない。
- `templates/head.html` の `<meta name="claude:search">` は、アーティファクトの検索用の説明（画面には出ない）。章立てや中身が大きく変わったら合わせて直す。制作の内幕は書かない。

## Git とアーティファクトの運用（依頼者の指示：確認不要）

- コミット、push、`main` へのマージ、アーティファクトの更新は、依頼者に確認せずに最後まで行う。「コミットしてよいか」「マージするか」は聞かない。
- 流れ：作業ブランチで作業 → `npm run all` と `look.py` が通ったらコミット → 作業ブランチを push → `main` にマージして `main` を push → アーティファクトを更新。
- 照合（`npm run validate`）が通らない、`look.py` でエラーやはみ出しが出る、マージで競合する、といった場合は止めて報告する。
- 完了報告には、ブランチ名、`main` へのマージ結果、アーティファクトの版を書く。

### 作業場所が2つある（2026-12-13 から）

- クラウドの Claude Code と、PC（Windows）の Antigravity に写したフォルダの2か所で作業する。どちらでも、始める前に `git pull` で最新にし、終わったら `main` への push まで済ませる（片方に push していない変更を残さない）。
- PC では Claude Code と Gemini が同じフォルダで動く。同じファイルを2体で同時に直さない（直す前に、どちらが直すかを依頼者に確かめる）。コミット・push・マージ・アーティファクトの更新は Claude Code が行う。Gemini 向けの入口は `AGENTS.md`。
- アーティファクトの更新：PC の Claude Code でもできる（2026-12-13 に、中身を変えない置き換えで書き込めることを確認）。PC ではクラウドの Artifact ツールではなく claude-artifacts の MCP を使う。`get_artifact`（スラッグ `5ffe06f7-1da6-4621-aef6-d9345f021ede`、上の URL でも可）で live の版を見て、それを `base_version` に渡して `edit_version` で公開する。置き換えは `node scripts/artifact-edits.js <旧版> dist/draffia.html <out.json>` で作る（旧版は、公開中の版に当たる commit から `git show <commit>:dist/draffia.html` で取り出す。1回は64件・old_text 合計 64 KiB まで）。公開中の文書は、サーバーが付ける枠の1行（`<!doctype html>…<body>`）に `dist/draffia.html` が続く形。`dist/draffia.html` は `<!DOCTYPE html>` で始まらずこの枠に頼っているので、`publish_files` で丸ごと送ることは避けている（枠が付かないと表示が崩れるおそれがある。未検証）。公開後は `read_artifact`（limit 1）の `total_lines` と、長い置き換えの箇所を読んで確かめる（4 KiB を超える行は複数行に数えられる）。
- PC の道具：Playwright（Node 用・Python 用）と Chromium は `package.json` に入れていない。クラウドに最初から入っているブラウザと版をずらさないため。PC では `package.json` を変えずに入れ、`npm install` をやり直して消えたら入れ直す。版はクラウドの Chromium 153（クラウドで作った PDF の生成元が `Skia/PDF m153`）に合わせて 1.63.0：`npm install --no-save playwright@1.63.0`、`python3 -m pip install playwright==1.63.0`、`npx playwright install chromium`。
- PC の Python は 3.13。Windows の既定では `python3` が Microsoft Store の入口で動かないので、Python 3.13 のフォルダに `python.exe` の写しを `python3.exe` として置いてある（Python を入れ直したら置き直す）。`python` は 3.10 のまま。
- PC の clone は `git config core.autocrlf input`（このリポジトリだけの設定）。Windows の既定（true）だと手元のファイルが CRLF になり、`dist/` の生成物がクラウドと一致しない。clone し直したら設定し、手元のファイルを取り出し直す。
- PC で作る PDF は、指定のフォントに無い数文字だけ MS ゴシック・メイリオで代わりに出る（クラウドは IPA ゴシック）。
- `npm run all` は中身を変えていなくても `pdf/` の PDF に差分を出す（作成日時が埋め込まれるため）。レポートの中身を変えていない作業では、PDF をコミットせず `git restore pdf` で戻す。

## 性能変更の手順

1. `spec/draffia.md` に新仕様を追記（原文は残す）。
2. `src/data.js` の `SP.draffia`（`b` 種族値、`t` タイプ、`skin` 変換先）と `DM`（技）を更新。
   - 専用技の挙動：`src/core.js` の `drfAtk`（`mv.rondo` 分岐。ロンドは物理技）と `src/engine.js` の `eff(…, {rondo})`（妖・氷を×2に上書き）。
3. 型の配分を変えるなら `src/sets.js`。ダブル耐久型は `scripts/analysis/opt.js` で探索できる。
4. `npm run all`：照合 13/13 → `dist/draffia.html` と `notes/claims.md` → `notes/calc-snapshot.md` → `pdf/` の PDF 3点。
5. `git diff notes/claims.md` で、本文中のどの数値が変わったかを見る。値の前後の判定（有利・不利、「耐える」「抜ける」などの言い回し）が数値と食い違っていないかを確認し、`templates/body.html` を直す。
6. 主観の値（総合評価、予想順位、レーダー、採用率）は `src/report.config.js` で見直す。採用率は項目ごとに多い順に並べる（「その他」は末尾。崩れるとビルドが止まる）。特性の割合は型の内訳と矛盾させない（例：スキンの型の合計がスキンの割合を超えない）。
7. `python3 scripts/look.py` は1回だけ。エラーとはみ出しがなければ公開する。Python の playwright が無い環境では `pip install playwright` のうえ `--chrome /opt/pw-browsers/chromium` を付ける。
8. PDF は手順4の `npm run all` で `pdf/` に作り直される（PDF だけなら `npm run pdf`）。はみ出しが 0 でなければ直す。
9. コミット・push・`main` へのマージまで確認なしで行う（上の「Git とアーティファクトの運用」）。

## 自動で追従するもの

- 生成表：`scripts/build.js` が `templates/body.html` の `<!--@NAME-->` を埋める（同じ名前が複数あってもすべて置換）。
  SPRITE、ILLUST、ARCHIVE、TYPECHIPS、DEFCHART、SKINTABLE、RADAR、RADARTABLE、STATBARS、SINGLES_ATK、SINGLES_DEF、CHEER、SPEEDTBL、TERA、TRAINING、EXP_LR、EXP_FACADE、EXP_SYL、EXP_ES、RANKAXIS、ADOPT_S、ADOPT_D。
  ロンドの優先度は `DM.rondo.pri`（スキン版）と `priIntim`（いかく版）から表とページ内計算機に入る。
- 本文中の数値：`{{…}}` トークン（下記）。ビルド時に計算し、`notes/claims.md` に「章・値・前後の文・トークン」を一覧で書き出す。
- 型の定義：`src/sets.js`。本文・生成表・スナップショットが同じ定義を使う。
- 主観の値：`src/report.config.js`（評価、順位、レーダーの値と根拠、採用率）。
- ページ内の実数値計算機・ダメージ計算機も `src/` を読むので追従する（§3.6 にあった「ロンドの素早さ上昇チェッカー」は v5 で条件がなくなったため撤去した）。

## 手書きのまま残っているもの（性能を変えたら要確認）

- 判定ラベル：§2.1 対面表と §3.1 関係表の「有利・五分・不利」など。件数（表2-1の内訳）は自動。§2.1 と世界線PDFの対面表は「満タンから1対1・お互いテラスタルなし・相手は主流の型（主流の型どうしで勝敗が割れる相手は五分）」で判定する（`notes/assumptions.md` の10）。
- §1.6 習得技の★評価、§1.5 のロンド対タイプ表、§1.3 の補足文、§1.4 の特性説明。
- 型カードの持ち物・テラス・技構成と、定性的な説明（「物理はいかく込みで受ける配分」など）。
- §3.3 のガオガエン側の列、§3.2・§3.7・§5・§7.3 の文章、§7 の総評文。
- 環境の順位（使用率○位）と仮想敵の配分（`src/core.js` の `TARGETS`・`ATTACKS`）。
- ロンドの命中・PP・優先度など仕様そのものの値（`spec/draffia.md` が正）。本文の「優先度+2」「A・C・S+2」「A+1・C+1・S+2」「踊り技・非接触」「特性を消されても元の分岐のまま」「みがわりに当たっても上昇する」と v7 で決めた8点（`spec/draffia.md` の v7 節）は手書き。
- `scripts/build.js` の EXP_SYL・EXP_ES の文章のうち、上昇の段階数（+1/+2/+4の列）と「止め方」「残る壁」の記述。
- §5.2 の試作構築（T-D3 輪舞ブイズを含む）の相方と持ち物。
- `notes/findings.md`・`notes/forecast.md` は v1 時点の作業メモで、自動更新されない。
- §0 冒頭の改訂記録（v1既読者向け）は履歴なので、数値もトークンにせず固定で書いている。次に性能を変えたら、既存の記録は残し、新しい版の記録を上に足す（ヘッダーの `REV.n` も上げる）。最新の記録だけを `<details class="panel rev latest" open>` で開いた状態に置き、古い記録はその下の「過去の改訂」の箱（`<details class="panel rev rev-past">` の中の `rev-list`）に `<details class="rev">` として新しい順に並べる。新しい版を足すときは、それまでの最新を `latest`・`open`・`panel` を外して過去の箱の先頭へ移し、箱の見出し（「過去の改訂（v7〜v2）」など）の範囲も直す。

## A4資料（PDF）

- PDF の成果物置き場は `pdf/`（中身は `pdf/README.md`）。`npm run pdf`・`npm run all` で毎回上書きされる。
- `templates/a4.html` → `scripts/a4.js` → `pdf/draffia-battle.pdf`（A4縦3枚。印刷前のHTMLは `dist/draffia-a4.html`）。
- 単独で読める資料として書く。「要約」「本編」「詳細は〜を参照」など、Web版の存在をうかがわせる文言は紙面に入れない（依頼者の指示）。版表示（REV）も入れない。ラボ風の飾りラベル（RONDO LAB・輪舞研究室・SPECIMEN DRF-001・「標本写真」のキャプション）も PDF には入れない（ガイドも同じ）。ラボ風の演出は Web版だけ。ただしガイド2枚目の「研究員メモ」の付箋は、依頼者の指示で残す（2026-12-14）。
- 数値はWeb版と同じトークン。§2.1 対面表の判定（有利・五分・不利の相手）、§1.6 習得技の評価（★と評価文。「実験記録○参照」は自動で外す）、採用率の各項目1位はWeb版・`report.config.js` から自動で入る。
- 文章・型の技構成・試作構築・要注意の相手は手書き。Web版を直したらこちらも合わせる。
- 実行するとページごとのはみ出し(px)が出る。0 以外なら文章を詰めて3枚に収める。フォントは Google Fonts を読む（届かないと IPA ゴシックで代わりに出る）。

## しょうかいガイド（PDF）

- 対戦に詳しくない人向けに「こういうポケモンです」を伝える、A4縦2枚の資料。`templates/guide.html` → `scripts/guide.js` → `pdf/draffia-guide.pdf`（`npm run pdf` で A4資料と続けて作る）。
- 口調は「です・ます」、ひらがな多めのやさしい文。丸ゴシック（Zen Maru Gothic）とクリーム・金・ピンクの配色。
- 中身は設定（spec）と §8 記録庫の物語から取る。新しい設定は作らない。物語からの引用は一字一句そのまま。
- 種族値のバーは `{{!base …}}` で自動。タイプ相性・性格・わざの説明は手書き。
- イラストは PDF 用の JPEG（`assets/draffia-sylveon.jpg`）を使う（WebP だと Chromium が再圧縮して PDF が数MBになる）。

## ロンドのない世界線（PDF）

- 「専用技ドラゴニックロンドを覚えなかったら」という仮定の考察（依頼者の思いつき、2026-11-05）。A4縦2枚。`templates/ifworld.html` → `scripts/ifworld.js` → `pdf/draffia-if-no-rondo.pdf`（印刷前のHTMLは `dist/draffia-if.html`、`npm run pdf` で続けて作る）。
- 前提は「ロンドだけを取り除き、タイプ・特性・種族値・ほかの習得技は現行のまま」。現行の仕様を変えたら、この資料も現行の仕様からロンドを抜いた姿として追従する。
- この資料だけは「ロンドあり」との比較が主題なので、比較の文言を紙面に書いてよい。ほかの PDF と同じく、Web版の存在や版の話（v1・v4 など）は書かない。
- 自動で入るもの：「ロンドあり」の対面判定（Web版 §2.1 `tbl-s-match` から名前で引く）、評価が変わる技の「ロンドあり」の★（§1.6 から技名で引く）、対面の集計と入れ替わり数、数値トークン。判定が入れ替わった行には印が付く。
- 計算は既存の型を流用する（鉢巻＝S1、スカーフ＝S2、竜舞＝S3、ダブル＝D1）。§8 の型の表は S1・S2・S3 の性格・努力値が同じ前提で見出し行にまとめており、揃っていなければ `ifworld.js` が止まる。
- 手書きのもの：ロンドなしの判定（鉢巻・スカーフ）と根拠、評価（シングルC-・80〜120位、ダブルC・50〜80位。2026-11-05 に見直し）と予想順位、ロンドなしの★、型、結論の文（入れ替わる5体の内訳。2026-12-14 に判定基準をそろえて7体から5体に）。性能やWeb版の対面表を変えたら見直す。

## 数値トークン

`templates/body.html`（と `build.js` 内の説明文、`report.config.js` のレーダー根拠）に `{{種類 引数…}}` で書く。
未知の種類・型・技・相手を書くとビルドが止まる。型は `src/sets.js` のキー（AS / S1 / S1A / S2 / S3 / S4 / S5 / D1 / D3 / D4）。

| トークン | 出力例 | 内容 |
|---|---|---|
| `{{dmg S1 rondo koraidon_as full}}` | 96〜116%（乱数1発 87.5%） | ドラフィア→相手。技は `DM`、相手は `TARGETS` のキー |
| `{{hit D1 ci_lance_d surv}}` | 93.8%で耐える | 相手→ドラフィア。攻撃は `ATTACKS` のキー。いかくは型の `intim` に従う |
| `{{kolist S1 rondo flutter_cs chienpao_as koraidon_as}}` | ハバタクカミとパオジアンは確定1発、コライドンは乱数1発（87.5%） | 確定数でまとめた一文 |
| `{{stat S4}}` / `{{stat S4 hp2}}` | 202-150-128-×-86-130 / 101 | 実数値（`hp`〜`spe`、`hp2`・`hp4` は1/2・1/4） |
| `{{ev D1}}` / `{{ev D1 def}}` / `{{nat D1}}` | H252 B60 D196 / 60 / しんちょう | 努力値・性格 |
| `{{spe koraidon jolly 252 +1}}` | 307 | 任意のポケモンの素早さ（補正 `x1.5`・`+1` など） |
| `{{setspe S2}}` / `{{setspe S3 +1}}` | 267 | 型の素早さ（スカーフ込み、ランク補正可） |
| `{{spcmp S1 chienpao jolly 252}}` | 相手が先手（205対178） | 1体との素早さ比較（5番目に相手の補正） |
| `{{spvs S1 urshifur/jolly ogerpon/jolly tornadus/timid}}` | 連撃ウーラオス（163）より速く、オーガポン（178）と同速で、トルネロス（179）より遅い | 複数との比較。`種族/性格[/努力値[/補正]]`、努力値の省略は252 |
| `{{fasterlist S1 calyrexs/timid …}}` | 黒バドレックス、… | ドラフィアより速い相手の名前 |
| `{{base}}` / `{{base hp}}` / `{{base top2}}` / `{{base incineroar def}}` | H95 A130 … ／ 525 / 95 / 攻撃130・素早さ110 | 種族値（種族省略でドラフィア） |
| `{{bp doubleedge skin}}` / `{{bp doubleedge skin x2}}` | 144 / 288 | 威力（`skin` でスキン補正後） |
| `{{eff weak}}` / `resist` / `immune` | 氷・竜・妖 | ドラフィアの弱点・半減・無効 |
| `{{grade S}}` / `{{rank D settled}}` | B+ / 10〜20位 | `report.config.js` の値 |
| `{{tally tbl-s-match}}` | 有利9・五分5・不利6 | 指定 id の表の判定ラベルを数える |

- `dmg` のオプション：`nofinal`（相手のマルチスケイルなど満タン特性を外す）、`snow`（相手がこおりタイプならゆきで防御1.5倍）、`tt=タイプ`（相手のテラス）、`stage=N`（攻撃ランク）、`item=band|lo`、`tera=タイプ`、`unaware`、`hh`、`burn`、`st`、`crit`、`dbl`、`ruin`。
- `hit` のオプション：`intim` / `nointim`、`haban`、`av`、`tera=タイプ`。
- 書式：`pct`（96〜116%、既定）、`ko`（乱数1発（87.5%））、`full`（両方）、`p1`（1発の確率）、`surv`（耐える確率）、`range`（ダメージ値）。割合は下限切り捨て・上限切り上げ。
- `{{!…}}` は値だけ入れて claims に載せない（計算機の初期値など）。タグの属性内のトークンも載せない。
- 判定そのものを出すトークン（`ko`・`surv`・`spcmp`・`spvs`・`kolist`）を優先すると、性能が変わっても文が食い違いにくい。

## 計算の約束事

- `notes/assumptions.md` に仕様の解釈をまとめた。変える場合は §1.7 も直す。
- スキン補正は BP 修正 4915。てだすけ（6144）と重ねるときは HH を先に積む（Smogon と一致）。
- アクセルブレイク・イナズマドライブの抜群時補正は BP 修正 5461（最終補正ではない）。
- わざわいのつるぎ・たまは防御・特防側の修正 3072。
- 急所は攻撃側のマイナスランクと防御側のプラスランク、壁を無視。いかくは急所技に効かない。
- エンジンを触ったら `npm run validate` を必ず通す。

## デザイン

- トークンは `templates/head.html` の `:root`（ライト）と2つのダーク定義。色は必ずトークン経由。
- フォント：Dela Gothic One（見出し）、Zen Kaku Gothic New（本文）、IBM Plex Mono（数値）、Yomogi（研究員メモ）。
- 実在のポケモンやキャラクターの絵は描かない。表紙にあった抽象アニメーション「輪舞観測図」は依頼者の指示で撤去した（戻さない）。
- ドラフィアの外観は依頼者のドット絵を使う。原本は `spec/sprite/draffia.png`（最新）と `spec/sprite/draffia-v1.jpg`（初回）。表紙の「標本写真」には `python3 scripts/assets.py` で 72×58 に戻した `assets/draffia.png` を data URI で埋め込み、`image-rendering: pixelated` で3倍表示する。
- 依頼者のイラスト `spec/art/draffia-sylveon.png`（ニンフィアとドラフィア）は、assets.py で幅1400pxの WebP（`assets/draffia-sylveon.webp`）にして §1.1 の図1-2「観察記録」に埋め込む。
- 画像を差し替え・追加したら `python3 scripts/assets.py` を実行してからビルドする。
- 原本の透明な画素には灰色の色情報が残っている（透過を無視するビューアでは汚れて見えるが、ページ上は問題ない）。

## 環境データ

- `research/environment-s41.md`：レギュレーション、シーズン41のシングル上位20・ダブル上位50（2026-11-03時点）、出典URL。
- `research/environment-2026-12-14.md`：出典をポケモンバトルデータベースに統一した最新版。シングル・ダブルとも1〜60位と、考察に使う相手（シングル32体・ダブル35体）の持ち物・テラス・特性・性格・技の採用率。
- 個別ページは `python3 scripts/pokedb.py --rule 0|1 <コード…>` で取る（WebFetch では本文が途中で切れるページがある）。
- 本文の想定とデータの食い違いは `notes/data-check-2026-12-14.md` にまとめた。
- 更新するときは同じ出典を取り直し、日付つきファイルを追加。対面表・関係表の順位も直す。
