/* v8 ダブル関係表（§3.1）の判定材料を出す。読み取り専用（ファイルを書かない）。
   並び：D-1（陽気AS・ステップエール・おんみつマント）＋ニンフィア（控えめ H4 C252 S252、持ち物なし）。
   1ターン目：D-1 がロンドを相手に撃ち（優先度+2）、ステップエールで+2になったニンフィアがハイパーボイス（全体）。
   3つの問い（notes/v8-plan-2026-12-14.md の C3）：
     ①止められるか：主流の型が、ニンフィアを眠らせる（キノコのほうし）手段を持つか。ワイドガードはハイパーボイスを止める（ドレインキッスに替えて計算する）。
     ②倒せるか：ロンドと+2のハイパーボイス（ワイドガード持ちにはドレインキッス）の合計で、1ターン目に倒せるか。
       サイコフィールド・テイルアーマーの相手にはロンドが当たらない（りゅうのまいで上昇だけ渡す）。いかく持ちの相手にはロンドが-1。
     ③返されるか：相手の主流の技が、ドラフィア（H4）かニンフィア（H4）を1発で落とすか。素早さ・優先度でニンフィアより先に動くかも見る。
   使い方：node scripts/analysis/doubles-v8.js */
const C = require('../../src/core.js');
const {SETS} = require('../../src/sets.js');
const E = C.E;

const drf = C.stats('draffia', SETS.D1.nat, SETS.D1.ev);
const syl = C.stats('sylveon', 'modest', {hp: 4, spa: 252, spe: 252});
const SYL2 = E.boost(syl.spe, 2);
const f1 = (x) => x.toFixed(1);

function tgObj(key) { const t = C.target(key); return {sp: t.sp, st: t.st, final: t.final || [], defStage: t.defStage || 0, label: t.label}; }
function tgLocal(sp, nat, ev, label, final) { return {sp, st: C.stats(sp, nat, ev), final: final || [], defStage: 0, label}; }
function atkLocal(sp, nat, ev, mv, label) { return Object.assign({sp, nat, ev, st: C.stats(sp, nat, ev), label}, mv); }

// ロンド（D-1）と +2 ニンフィアの技のロール
function rondoRolls(t, stage) {
  return E.rolls({bp: C.DM.rondo.bp, atk: drf.atk, atkStage: stage || 0, def: t.st.def, defStage: t.defStage, stab: 6144,
    eff: E.eff('Dragon', C.SP[t.sp].t, {rondo: true}), finalMods: t.final});
}
function sylRolls(t, move, first, screen) {
  const fm = (first ? t.final : []).slice(); if (screen) fm.push(2732);
  if (move === 'hv') return E.rolls({bp: 90, bpMods: [4915], atk: syl.spa, atkStage: 2, def: t.st.spd, defStage: 0, stab: 6144, eff: E.eff('Fairy', C.SP[t.sp].t), spread: true, finalMods: fm});
  return E.rolls({bp: 50, atk: syl.spa, atkStage: 2, def: t.st.spd, defStage: 0, stab: 6144, eff: E.eff('Fairy', C.SP[t.sp].t), finalMods: fm}); // ドレインキッス
}
function comboP(a, b, hp) { let n = 0; for (const x of a) for (const y of b) if (x + y >= hp) n++; return n / (a.length * b.length); }
const pct = (r, hp) => `${f1(Math.min(...r) / hp * 100)}〜${f1(Math.max(...r) / hp * 100)}%`;

// 相手の攻撃 → ドラフィア（D-1）／ニンフィア
function hitDrf(p) { return C.vsDrf(p, {st: drf}); }
function hitSyl(p) { return C.vsDrf(p, {st: syl, tera: 'Fairy'}); }
const ko = (r) => `${f1(r.minPct)}〜${f1(r.maxPct)}% ${r.ko ? r.ko.text : ''}`;

const A = (k) => C.attack(k);
const FLARE_INC = atkLocal('incineroar', 'adamant', {hp: 252, atk: 252}, {cat: 'phys', bp: 120, type: 'Fire', stab: 6144}, 'ガオガエン｜意地 H252 A252｜フレアドライブ');
const MOON_WHIMS = atkLocal('whimsicott', 'timid', {hp: 252, spe: 252}, {cat: 'spec', bp: 95, type: 'Fairy', stab: 6144}, 'エルフーン｜臆病 H252 S252｜ムーンフォース');
const WOOD_RILLA = atkLocal('rillaboom', 'adamant', {hp: 252, atk: 252}, {cat: 'phys', bp: 120, type: 'Grass', stab: 6144, bpMods: [5325]}, 'ゴリランダー｜意地 H252 A252・グラスフィールド｜ウッドハンマー');
const GLIDE_RILLA = atkLocal('rillaboom', 'adamant', {hp: 252, atk: 252}, {cat: 'phys', bp: 55, type: 'Grass', stab: 6144, bpMods: [5325]}, 'ゴリランダー｜同・グラススライダー（優先度+1）');
const SHADOW_FM = atkLocal('fluttermane', 'timid', {hp: 4, spa: 252, spe: 252}, {cat: 'spec', bp: 80, type: 'Ghost', stab: 6144}, 'ハバタクカミ｜臆病 C252｜シャドーボール');
const FLARE_KOR = atkLocal('koraidon', 'adamant', {atk: 252, spe: 252}, {cat: 'phys', bp: 120, type: 'Fire', stab: 4096, atkMods: [5461], weather: 6144}, 'コライドン｜意地 A252・晴れ｜フレアドライブ（テラスなし）');
const CLAP_BOLT = atkLocal('ragingbolt', 'modest', {hp: 252, spa: 252}, {cat: 'spec', bp: 70, type: 'Electric', stab: 6144, atkMods: [5325]}, 'タケルライコ｜控えめ H252 C252・ブーストエナジー｜じんらい（優先度+1）');
const SB_LANDO = atkLocal('landoi', 'modest', {hp: 4, spa: 252, spe: 252}, {cat: 'spec', bp: 90, type: 'Poison', stab: 4096, bpMods: [5325], finalMods: [5324]}, '化身ランドロス｜控えめ C252・ちからずく・いのちのたま｜ヘドロばくだん');
const EP_LANDO = atkLocal('landoi', 'modest', {hp: 4, spa: 252, spe: 252}, {cat: 'spec', bp: 90, type: 'Ground', stab: 6144, bpMods: [5325], finalMods: [5324]}, '化身ランドロス｜同・だいちのちから');
const WC_HANDS = atkLocal('ironhands', 'adamant', {hp: 252, atk: 252}, {cat: 'phys', bp: 90, type: 'Electric', stab: 6144}, 'テツノカイナ｜意地 H252 A252｜ワイルドボルト');
const DP_HANDS = atkLocal('ironhands', 'adamant', {hp: 252, atk: 252}, {cat: 'phys', bp: 75, type: 'Fighting', stab: 6144}, 'テツノカイナ｜同・ドレインパンチ');
const HW_CHIYU = atkLocal('chiyu', 'timid', {spa: 252, spe: 252}, {cat: 'spec', bp: 95, type: 'Fire', stab: 6144, spread: true, beads: true}, 'イーユイ｜臆病 C252・スカーフ｜ねっぷう（全体）');
const OH_CHIYU = atkLocal('chiyu', 'timid', {spa: 252, spe: 252}, {cat: 'spec', bp: 130, type: 'Fire', stab: 6144, beads: true}, 'イーユイ｜同・オーバーヒート');
const FD_VOLC = atkLocal('volcarona', 'timid', {spa: 252, spe: 252}, {cat: 'spec', bp: 80, type: 'Fire', stab: 6144}, 'ウルガモス｜臆病 C252｜ほのおのまい');
const PJ_URSS = atkLocal('urshifus', 'adamant', {atk: 252, spe: 252}, {cat: 'phys', bp: 80, type: 'Poison', stab: 4096, atkMods: [6144]}, '一撃ウーラオス｜意地 A252・ハチマキ｜どくづき');
const HS_GROU = atkLocal('groudon', 'adamant', {hp: 252, atk: 252}, {cat: 'phys', bp: 120, type: 'Fire', stab: 4096, weather: 6144}, 'グラードン｜意地 H252 A252・晴れ｜ヒートスタンプ（テラスなし）');
const HSLAM_ZAMA = atkLocal('zamazentac', 'impish', {hp: 252, def: 252}, {cat: 'phys', bp: 120, type: 'Steel', stab: 6144}, 'ザマゼンタ(王)｜わんぱく H252 B252｜ヘビーボンバー');
const CUDGEL_FIRE = atkLocal('ogerpon', 'adamant', {atk: 252, spe: 252}, {cat: 'phys', bp: 100, type: 'Fire', stab: 6144, bpMods: [4915]}, 'オーガポン（かまど）｜意地 A252｜ツタこんぼう（炎）');
const CUDGEL_WATER = atkLocal('ogerpon', 'adamant', {atk: 252, spe: 252}, {cat: 'phys', bp: 100, type: 'Water', stab: 6144, bpMods: [4915]}, 'オーガポン（いど）｜意地 A252｜ツタこんぼう（水）');
const ES_DNITE = A('dnite_es_nt');
const SPIRIT_GRIM = atkLocal('grimmsnarl', 'careful', {hp: 252, spd: 252}, {cat: 'phys', bp: 75, type: 'Fairy', stab: 6144}, 'オーロンゲ｜慎重 H252 D252｜ソウルクラッシュ');

const NODNITE = Object.assign({}, tgObj('dragonite_h'), {final: [], label: 'カイリュー（H252・せいしんりょく）'});
const OPP = [
  [1, 'ミライドン', [tgObj('miraidon_cs')], {}, [A('mir_draco_specs'), A('mir_drift_specs')], 'おくびょう205・ひかえめ187、スカーフ15%は307'],
  [2, 'ガオガエン', [tgObj('incin_hb'), tgObj('incin_hd')], {intim: true, fakeout: true}, [A('incin_knock_d'), FLARE_INC], ''],
  [3, '黒バドレックス', [tgObj('calyrexs_cs')], {}, [A('cs_barrage_lo_d')], 'おくびょう222。タスキ48%'],
  [4, '連撃ウーラオス', [tgObj('urshifur_as')], {}, [A('ursr_ss_band'), A('ursr_cc_band')], 'いじっぱりスカーフ223・ようきスカーフ244。アクアジェット（優先度+1）'],
  [5, '白バドレックス', [tgObj('calyrexi_ha')], {}, [A('ci_lance_d')], 'トリックルーム82%'],
  [6, 'ザマゼンタ(王)', [tgObj('zamazenta_hb')], {wideGuard: true}, [A('zama_bp_d'), HSLAM_ZAMA], 'ワイドガード91%'],
  [7, 'エルフーン', [tgObj('whims_h')], {}, [MOON_WHIMS], 'いたずらごころ（おいかぜ・アンコール・ちょうはつ）'],
  [8, 'ゴリランダー', [tgObj('rilla_ha')], {fakeout: true}, [WOOD_RILLA, GLIDE_RILLA], 'ねこだまし94%'],
  [9, 'パオジアン', [tgObj('chienpao_as')], {}, [A('pao_icicle_none')], 'ようき205。タスキ61%。ふいうち・こおりのつぶて'],
  [10, 'ルナアーラ', [tgObj('lunala_hc')], {wideGuard: true}, [A('lunala_moon'), A('lunala_mg_d')], 'ワイドガード78%、トリル67%'],
  [11, 'ハバタクカミ', [tgObj('flutter_cs')], {}, [A('fm_moon_timid'), SHADOW_FM], 'おくびょう205。タスキ47%、ブーストエナジー26%（素早さ×1.5で307）'],
  [12, 'コライドン', [tgObj('koraidon_as'), tgObj('koraidon_h')], {}, [A('kor_outrage'), FLARE_KOR], 'ようき205'],
  [13, 'カイオーガ', [tgObj('kyogre_cs'), tgObj('kyogre_h')], {}, [A('kyo_spout_d'), A('kyo_icebeam')], 'スカーフ18%'],
  [14, 'トルネロス', [tgObj('tornadus_h')], {}, [A('tornadus_bleak_d')], 'ちょうはつ60%（りゅうのまいだけ止まる）、おいかぜ'],
  [15, 'タケルライコ', [tgObj('bolt_h')], {}, [A('bolt_draco_d'), CLAP_BOLT], ''],
  [16, 'モロバレル', [tgObj('amoong_hb')], {spore: true}, [], 'キノコのほうし98%、いかりのこな'],
  [17, 'オーロンゲ', [tgObj('grimmsnarl_hd')], {screen: true}, [SPIRIT_GRIM], 'ひかりのかべ89%（いたずらごころ）、でんじは69%'],
  [18, 'オーガポン', [tgObj('ogerpon_as')], {}, [A('oger_cudgel_rock'), CUDGEL_FIRE, CUDGEL_WATER], 'めんで型が割れる（いしずえ42・かまど33・いど23）'],
  [19, 'ガチグマ', [tgLocal('ursaluna', 'brave', {hp: 252, atk: 252}, 'ガチグマ（H252 A252）')], {}, [A('ursaluna_facade_d')], 'トリル下'],
  [20, '化身ランドロス', [tgLocal('landoi', 'modest', {hp: 4, spa: 252, spe: 252}, '化身ランドロス（H4 CS）')], {}, [EP_LANDO, SB_LANDO], 'スカーフ17%'],
  [21, 'イエッサン♀', [tgObj('indeedee_hb')], {pt: true}, [], 'サイコフィールド（ロンドが当たらない）、このゆびとまれ、トリル'],
  [22, 'テツノカイナ', [tgObj('ironhands_ha')], {fakeout: true}, [DP_HANDS, WC_HANDS], 'ねこだまし97%'],
  [23, 'ドーブル', [tgLocal('smeargle', 'jolly', {hp: 4, spe: 252}, 'ドーブル（H4 S252）')], {spore: true, fakeout: true}, [], 'キノコのほうし90%、ワイドガード38%、タスキ88%'],
  [24, 'イーユイ', [tgObj('chiyu_cs')], {}, [A('chiyu_dp_d'), HW_CHIYU, OH_CHIYU], 'スカーフ71%（250でニンフィアより速い）'],
  [25, 'リキキリン', [tgObj('farigiraf_hb')], {armorTail: true}, [], 'テイルアーマー（ロンドが当たらない）、トリル97%'],
  [26, 'ウルガモス', [tgLocal('volcarona', 'bold', {hp: 252, def: 252}, 'ウルガモス（HB特化）'), tgLocal('volcarona', 'timid', {hp: 4, spa: 252, spe: 252}, 'ウルガモス（H4 CS）')], {}, [FD_VOLC], 'いかりのこな57%'],
  [27, 'カイリュー', [NODNITE], {}, [A('dnite_outrage'), ES_DNITE], 'せいしんりょく84%（マルチスケイルは16%）'],
  [28, '一撃ウーラオス', [tgLocal('urshifus', 'adamant', {hp: 4, atk: 252, spe: 252}, '一撃ウーラオス（H4 AS）')], {}, [A('urss_wb_band_d'), PJ_URSS], 'タスキ35%・ハチマキ33%・スカーフ20%'],
  [30, 'グラードン', [tgLocal('groudon', 'adamant', {hp: 252, atk: 252}, 'グラードン（H252 A252）')], {}, [A('groudon_pb_d'), HS_GROU], ''],
];

console.log(`D-1 ${drf.hp}-${drf.atk}-${drf.def}-${drf.spa}-${drf.spd}-${drf.spe} / ニンフィア ${syl.hp}-${syl.def}-${syl.spa}-${syl.spd}-${syl.spe}（+2で${SYL2}）\n`);
for (const [rank, name, tgs, fl, atks, note] of OPP) {
  console.log(`## ${rank} ${name}${note ? '（' + note + '）' : ''}`);
  const flags = Object.keys(fl).join(','); if (flags) console.log(`  止める手段など: ${flags}`);
  for (const t of tgs) {
    const spe = t.st.spe;
    const blocked = fl.pt || fl.armorTail;
    const r1 = blocked ? null : rondoRolls(t, fl.intim ? -1 : 0);
    const mv = fl.wideGuard ? 'dk' : 'hv';
    const r2 = sylRolls(t, mv, !r1, fl.screen);
    const p = r1 ? comboP(r1, r2, t.st.hp) : comboP([0], r2, t.st.hp);
    console.log(`  ${t.label} HP${t.st.hp} S${spe}: ロンド ${r1 ? pct(r1, t.st.hp) : '当たらない'}${fl.intim ? '（いかく-1）' : ''} ／ +2${mv === 'hv' ? 'ハイパーボイス' : 'ドレインキッス'} ${pct(r2, t.st.hp)} → 合計で倒す確率 ${f1(p * 100)}%`);
  }
  for (const a of atks) console.log(`  返し ${a.label}: ドラフィア ${ko(hitDrf(a))} ／ ニンフィア ${ko(hitSyl(a))}`);
}

// 29 テラパゴス（ステラフォルム。種族値 H95 A95 B110 C105 D110 S85・ノーマル。src/data.js にないので、ここで実数値を出す）
// テラスシェル：満タンのとき受ける技はすべて効果いまひとつ（1発目のロンドに×0.5、2発目のハイパーボイスは通常）。
{
  const st = {}; ['hp', 'atk', 'def', 'spa', 'spd', 'spe'].forEach((k, i) => { st[k] = E.calcStat([95, 95, 110, 105, 110, 85][i], {hp: 252, spa: 252}[k] || 0, 31, k === 'spa' ? 1.1 : k === 'atk' ? 0.9 : 1, k === 'hp'); });
  const r1 = E.rolls({bp: C.DM.rondo.bp, atk: drf.atk, def: st.def, stab: 6144, eff: 0.5});
  const r2 = E.rolls({bp: 90, bpMods: [4915], atk: syl.spa, atkStage: 2, def: st.spd, stab: 6144, eff: 1, spread: true});
  console.log(`## 29 テラパゴス（ひかえめ H252 C252、テラスシェル）\n  HP${st.hp} S${st.spe}: ロンド ${pct(r1, st.hp)}（テラスシェルで×0.5） ／ +2ハイパーボイス ${pct(r2, st.hp)} → 合計で倒す確率 ${f1(comboP(r1, r2, st.hp) * 100)}%`);
  const tc = {sp: 'draffia', st, cat: 'spec', bp: 120, type: 'Normal', stab: 6144, label: 'テラパゴス｜控えめ H252 C252｜テラクラスター（テラスタル前はノーマル）'};
  console.log(`  返し ${tc.label}: ドラフィア ${ko(hitDrf(tc))} ／ ニンフィア ${ko(hitSyl(tc))}`);
}
// 31 ザシアン(王)（相方／警戒）：敵のときの値
{
  const t = tgObj('zacianc_as');
  const r1 = rondoRolls(t), r2 = sylRolls(t, 'hv', false);
  console.log(`## 31 ザシアン(王)\n  ${t.label} HP${t.st.hp} S${t.st.spe}: ロンド ${pct(r1, t.st.hp)} ／ +2ハイパーボイス ${pct(r2, t.st.hp)} → 合計で倒す確率 ${f1(comboP(r1, r2, t.st.hp) * 100)}%`);
  for (const a of [A('zac_bb'), A('zac_pr')]) console.log(`  返し ${a.label}: ドラフィア ${ko(hitDrf(a))} ／ ニンフィア ${ko(hitSyl(a))}`);
}
// 黒バドレックスのタスキ型（持ち物補正なし）の返し
{
  const p = Object.assign({}, A('cs_barrage_lo_d'), {atkMods: [], finalMods: [], label: '黒バドレックス｜臆病 C252・タスキ｜アストラルビット（全体）'});
  console.log(`## 3 黒バドレックス（タスキ型）\n  返し ${p.label}: ドラフィア ${ko(hitDrf(p))} ／ ニンフィア ${ko(hitSyl(p))}`);
}
