/* ドラフィアの型（本文・表・スナップショットで共通に使う）。
   ここを変えると、本文中の {{… S1 …}} などのトークンと生成表がすべて追従する。
   skin: true はドラゴンスキン、false はステップエール（ダメージ計算ではノーマル技が竜にならないだけの違い）。 */
(function (root) {
  'use strict';
  const SETS = {
    AS:  {label: '陽気AS（持ち物補正なし）', nat: 'jolly', ev: {hp: 4, atk: 252, spe: 252}, skin: true, item: ''},
    S1:  {label: 'S-1 竜皮ハチマキ', nat: 'jolly', ev: {hp: 4, atk: 252, spe: 252}, skin: true, item: 'band'},
    S1A: {label: 'S-1変形 意地ハチマキ', nat: 'adamant', ev: {hp: 4, atk: 252, spe: 252}, skin: true, item: 'band'},
    S2:  {label: 'S-2 竜皮スカーフ', nat: 'jolly', ev: {hp: 4, atk: 252, spe: 252}, skin: true, item: '', speMul: 1.5},
    S3:  {label: 'S-3 竜舞（+1・珠・テラス竜）', nat: 'jolly', ev: {hp: 4, atk: 252, spe: 252}, skin: true, item: 'lo', tera: 'Dragon', atkStage: 1},
    S5:  {label: 'S-5 竜皮タスキ', nat: 'jolly', ev: {hp: 4, atk: 252, spe: 252}, skin: true, item: ''},
    D1:  {label: 'D-1 輪舞ブイズ（ステップエール・おんみつマント）', nat: 'jolly', ev: {hp: 4, atk: 252, spe: 252}, skin: false, item: ''},
    D2:  {label: 'D-2 味方撃ち補助（ステップエール・おだやか・こうげきの個体値0）', nat: 'calm', ev: {hp: 252, spd: 252}, iv: {atk: 0}, skin: false, item: ''},
    D3:  {label: 'D-3 竜皮アタッカー（クリアチャーム）', nat: 'jolly', ev: {hp: 4, atk: 252, spe: 252}, skin: true, item: ''},
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = {SETS};
  else root.RondoSets = {SETS};
})(typeof window !== 'undefined' ? window : globalThis);
