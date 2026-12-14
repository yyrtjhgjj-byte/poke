# 対戦の仕組みの確認（Pokémon Showdown のソース）　2026-12-14

ピア・レビューの指摘（`notes/review-2026-12-14.md`）を確かめるために読んだ、Showdown の実装の写し。
レポートの計算と解釈は Showdown に合わせている（`notes/assumptions.md`）。実機（ゲーム本体）では確かめていない。

## 出典

- https://raw.githubusercontent.com/smogon/pokemon-showdown/master/data/moves.ts
- https://raw.githubusercontent.com/smogon/pokemon-showdown/master/data/abilities.ts
- https://raw.githubusercontent.com/smogon/pokemon-showdown/master/data/items.ts
- https://raw.githubusercontent.com/smogon/pokemon-showdown/master/data/pokedex.ts
- https://raw.githubusercontent.com/smogon/pokemon-showdown/master/sim/pokemon.ts
- https://raw.githubusercontent.com/smogon/pokemon-showdown/master/sim/battle.ts
- 取得日：2026-12-14。master の HEAD は `bbd68c4f94134dda37434b8be0590e90b29db18a`。
- Bulbapedia（実機の挙動の説明）は、取得が 403 で読めなかった。

## 味方を狙った先制技（スキン版ロンドの味方撃ち）

| 相手側の手 | 味方を狙った先制技を | ソースの根拠 |
|---|---|---|
| サイコフィールド | 止めない | `psychicterrain` の `onTryHit` は `target.isAlly(source)` なら何もしない |
| ファストガード | 止めない | `quickguard` は `target: "allySide"` の場の状態で、使った側だけを守る |
| テイルアーマー・ビビッドボディ・じょおうのいげん | 止めない | `armortail` などの `onFoeTryMove` は、技の対象が持ち主の味方のときだけ止める |
| このゆびとまれ・いかりのこな | **引き寄せる**（誘導が先に動いたとき） | `followme` の `onFoeRedirectTarget` に味方かどうかの判定がない。`sim/pokemon.ts` の `getMoveTargets` は、ダブルの単体技すべてで `RedirectTarget` を走らせる（`if (this.battle.activePerHalf > 1 && !move.tracksTarget)`）。判定は `validTarget(誘導した側, 使い手, move.target)` だけ |
| ちょうはつ | 関係しない | ロンド（スキン版）は攻撃技 |

- 同じ優先度+2の中は素早さ順なので、誘導が引き寄せるのは、誘導した側がドラフィアより速いとき。
- 引き寄せられたロンドが相手に当たれば「攻撃が成功」なので、味方のイーブイ系は上がる（v6・v7）。味方は撃たれないので、じゃくてんほけんは発動しない。
- 実機で味方を狙った技が誘導されるかは**未確認**（Bulbapedia が読めなかった）。

## その他

- **マジックミラー**：`magicbounce` の `onTryHit` は、持ち主が対象の技だけを跳ね返す（場の技は `onAllyTryHitSide`）。隣の味方に向いたちょうはつ・キノコのほうしは守らない。
- **はやてがえし**：優先度+3、かくとう、威力65、接触、怯み100%（追加効果なので、おんみつマントで防げる）。相手が優先度0.1より上の攻撃技（変化技は除く）を選んでいないと失敗する。スキン版ロンドには当たり、いかく版（変化技）には失敗する。
- **ブーストエナジー**：晴れのときは使われずに残る（`onUpdate` で晴れでないときに使う）。晴れが切れると、その時点で使われて、こだいかっせいが発動する。晴れの構築で持たせるのは、晴れが切れたときの保険として成り立つ。
- **ものまねハーブ・びんじょう**：`onFoeAfterBoost` で相手の上昇を集め、`onAnyAfterMove`・`onAnySwitchIn`（優先度 -3）・テラスタルの後・ターンの終わりのどれかで、まとめて使う。1回の技の間の上昇（味方撃ちのロンド＋じゃくてんほけんの A・C+4・S+2）は、まとめて写される。
  - いかく版ロンドで、場の味方の上昇（A・C・S+2）と、交代で出た後続の上昇（S+1 など）を合算して写すかは、ロンドの実装の順番による。Showdown の とんぼがえり・すてゼリフでは、交代は技の後（`AfterMove` の後）に行われるので、場の味方の分だけが先に写される見込み（**未確認**：ロンドは架空の技で、実装が無い）。
- **ドラゴンエール**：受けた時点で竜タイプかを記録する。`protect` フラグがないので、味方のまもるを貫く。

## イーブイ系の特性（`data/pokedex.ts`）

| 種族 | 特性（0 ／ 1 ／ 隠れ） |
|---|---|
| イーブイ | にげあし ／ てきおうりょく ／ きけんよち |
| シャワーズ | ちょすい ／ ― ／ うるおいボディ |
| サンダース | ちくでん ／ ― ／ はやあし |
| ブースター | もらいび ／ ― ／ こんじょう |
| エーフィ | シンクロ ／ ― ／ マジックミラー |
| ブラッキー | シンクロ ／ ― ／ せいしんりょく |
| リーフィア | リーフガード ／ ― ／ ようりょくそ |
| グレイシア | ゆきがくれ ／ ― ／ アイスボディ |
| ニンフィア | メロメロボディ ／ ― ／ フェアリースキン |

- 表3-2 で使っている特性（てきおうりょく・ちょすい・ちくでん・もらいび・マジックミラー・せいしんりょく・ようりょくそ・アイスボディ・フェアリースキン）は、すべてある。
- どの特性が主流か（採用率）は調べていない。

## 取り直す手順

上の URL を curl で作業用のフォルダ（リポジトリの外）に落とし、`grep -n "^	psychicterrain: {"` のように技・特性・道具の名前で探す。落としたファイルはコミットしない。
