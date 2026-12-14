/* §3.5 輪舞の相棒比較（イーブイ系9体）の定義と計算。Web版（build.js の表3-2）と A4資料（a4.js）が同じものを使う。
   種族値はこの表だけで使うので SP には入れない（ニンフィア・グレイシアは SP から）。
   short は A4資料の表に載せる一言。 */
const C = require('../src/core.js');
const E = C.E;
const KEYS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
const LETTER = {hp: 'H', atk: 'A', def: 'B', spa: 'C', spd: 'D', spe: 'S'};

const BASE = {
  eevee: [55, 55, 50, 45, 65, 55], vaporeon: [130, 65, 60, 110, 95, 65], jolteon: [65, 65, 60, 110, 95, 130], flareon: [65, 130, 60, 95, 110, 65],
  espeon: [65, 65, 60, 130, 95, 110], umbreon: [95, 65, 110, 60, 130, 65], leafeon: [65, 110, 130, 60, 65, 95], glaceon: C.SP.glaceon.b, sylveon: C.SP.sylveon.b,
};
const stats = (sp, nat, ev) => Object.fromEntries(KEYS.map((k, i) => [k, E.calcStat(BASE[sp][i], ev[k] || 0, 31, C.NAT[nat][k] || 1, k === 'hp')]));
const STORED = (n) => 20 + 20 * n;  // アシストパワー：上昇の合計段階 n
/* ステップエール1回の上昇（v9：全能力+1）。UP_N はアシストパワーに数える段階（A・B・C・D・S の5つ）。
   味方撃ち（§6.5）は、じゃくてんほけんの+2 と合わせて WP_UP。 */
const UP = 1, UP_N = 5, WP_UP = UP + 2;

const SPC = {hp: 4, spa: 252, spe: 252}, PHY = {hp: 4, atk: 252, spe: 252};
const ROWS = [
  {sp: 'sylveon', jp: 'ニンフィア', t: 'Fairy', ab: 'フェアリースキン', nat: 'modest', ev: SPC, mv: 'ハイパーボイス（全体）', bp: 90, type: 'Fairy', bpMods: [4915], spread: true, tg: ['miraidon_cs'],
    short: '本命。全体技で竜・悪・格闘に抜群'},
  {sp: 'espeon', jp: 'エーフィ', t: 'Psychic', ab: 'マジックミラー', nat: 'timid', ev: SPC, mv: `アシストパワー（威力${STORED(UP_N)}）`, bp: STORED(UP_N), type: 'Psychic', tg: ['amoong_hb', 'miraidon_cs'],
    short: 'ちょうはつ・ほうしを跳ね返す'},
  {sp: 'glaceon', jp: 'グレイシア', t: 'Ice', ab: 'アイスボディ', nat: 'modest', ev: SPC, mv: 'ふぶき（全体）', bp: 110, type: 'Ice', spread: true, tg: ['rilla_av', 'miraidon_cs'],
    short: '全体技で最大火力。味方撃ちも可'},
  {sp: 'flareon', jp: 'ブースター', t: 'Fire', ab: 'もらいび', nat: 'adamant', ev: PHY, phys: true, mv: 'フレアドライブ', bp: 120, type: 'Fire', tg: ['zacianc_as', 'gholdengo_h'],
    short: 'ロンドの通らない鋼を受け持つ'},
  {sp: 'vaporeon', jp: 'シャワーズ', t: 'Water', ab: 'ちょすい', nat: 'modest', ev: SPC, mv: 'だくりゅう（全体）', bp: 90, type: 'Water', spread: true, tg: ['incin_hdav'],
    short: '火力は控えめ。しおふきを吸収'},
  {sp: 'umbreon', jp: 'ブラッキー', t: 'Dark', ab: 'せいしんりょく', nat: 'modest', ev: {hp: 252, spa: 252}, mv: `アシストパワー（威力${STORED(UP_N)}・不一致）`, bp: STORED(UP_N), type: 'Psychic', tg: ['amoong_hb'],
    short: 'いかく・ねこだましを受けず上昇を運ぶ'},
  {sp: 'jolteon', jp: 'サンダース', t: 'Electric', ab: 'ちくでん', nat: 'modest', ev: SPC, mv: '10まんボルト', bp: 90, type: 'Electric', tg: ['kyogre_cs'],
    short: '1回で黒バドを抜く。電気は竜に半減'},
  {sp: 'leafeon', jp: 'リーフィア', t: 'Grass', ab: 'ようりょくそ', nat: 'jolly', ev: PHY, phys: true, mv: 'リーフブレード', bp: 90, type: 'Grass', tg: ['urshifur_as'],
    short: '1回で黒バドを抜く。草は半減されやすい'},
  {sp: 'eevee', jp: 'イーブイ', t: 'Normal', ab: 'てきおうりょく', nat: 'adamant', ev: PHY, phys: true, mv: 'とっておき', bp: 140, type: 'Normal', stab: 8192, tg: ['miraidon_cs'],
    short: 'とっておきは撃つまでが重い'},
];

/* 各行に、ステップエール1回（UP）の後の素早さと相手ごとのダメージを付けて返す */
function rows() {
  return ROWS.map(r => {
    const st = stats(r.sp, r.nat, r.ev);
    const hits = r.tg.map(k => {
      const t = C.target(k);
      const res = E.summarize(E.rolls({bp: r.bp, bpMods: r.bpMods || [], atk: r.phys ? st.atk : st.spa, atkStage: UP, def: r.phys ? t.st.def : t.st.spd, defStage: r.phys ? (t.defStage || 0) : 0,
        stab: r.stab || (r.type === r.t ? 6144 : 4096), eff: E.eff(r.type, C.SP[t.sp].t), spread: !!r.spread, defMods: (!r.phys && t.av) ? [6144] : [], finalMods: t.final || []}), t.st.hp);
      return {key: k, label: t.label, res};
    });
    const evs = KEYS.filter(k => r.ev[k]).map(k => LETTER[k] + r.ev[k]).join(' ');
    return Object.assign({}, r, {st, spe0: st.spe, speUp: E.boost(st.spe, UP), evs, natJp: C.NAT[r.nat].jp, hits});
  });
}

/* §6.5 実験記録④：ステップエール（UP）とじゃくてんほけん（+2）で C+WP_UP になったニンフィア・グレイシアの火力。
   Web版（build.js の表6-5と文）と A4資料が同じ値を使う。 */
const WP_TG = ['miraidon_cs', 'miraidon_h', 'koraidon_as', 'rilla_av', 'farigiraf_hb', 'incin_hdav', 'calyrexi_ha', 'zamazenta_hb', 'zacianc_as', 'gholdengo_h'];
function wp() {
  const syl = C.stats('sylveon', 'modest', {hp: 4, spa: 252, spe: 252}), gla = C.stats('glaceon', 'modest', {hp: 4, spa: 252, spe: 252});
  const sp4 = (t, a, bp, type, o) => E.summarize(E.rolls(Object.assign({bp, atk: a, atkStage: WP_UP, def: t.st.spd, defStage: 0, stab: 6144, eff: E.eff(type, C.SP[t.sp].t), defMods: t.av ? [6144] : [], finalMods: t.final || []}, o || {})), t.st.hp);
  const heal = (d, t) => Math.round(Math.min(d, t.st.hp) * 3 / 4);
  const ok1 = (r) => r.ko.n === 1 && r.ko.p >= 0.9999;
  const uniq = (a) => [...new Set(a)];
  const out = [], koHv = [], koBz = [], rest = [], restN = new Set();
  let healMir = 0;
  for (const k of WP_TG) {
    const t = C.target(k), jp = C.SP[t.sp].jp;
    const hv = sp4(t, syl.spa, 90, 'Fairy', {bpMods: [4915], spread: true}), dk = sp4(t, syl.spa, 50, 'Fairy'), bz = sp4(t, gla.spa, 110, 'Ice', {spread: true});
    if (ok1(hv)) koHv.push(jp); else { rest.push(jp); restN.add(hv.ko.text); }
    if (ok1(bz)) koBz.push(jp);
    const h1 = heal(dk.min, t), h2 = heal(dk.max, t);
    if (k === 'miraidon_cs') healMir = h1;
    out.push({t, hv, dk, bz, h1, h2});
  }
  const amT = C.target('amoong_hb');
  return {
    syl, gla, rows: out, koHv: uniq(koHv), koBz: uniq(koBz), rest: uniq(rest), restN: [...restN], healMir,
    fd: sp4(C.target('kyogre_h'), gla.spa, 70, 'Ice', {eff: 2}),
    amB: sp4(amT, gla.spa, 110, 'Ice', {spread: true}), amH: sp4(amT, syl.spa, 90, 'Fairy', {bpMods: [4915], spread: true}),
  };
}
/* 「142〜170%（確定1発）」「86〜102%（乱数1発 12.5%）」の形（トークンの full と同じ） */
const rg = (r) => `${Math.floor(r.minPct)}〜${Math.ceil(r.maxPct)}%（${r.ko.text.replace(/\((.*)\)/, ' $1')}）`;

module.exports = {BASE, STORED, UP, UP_N, WP_UP, rows, wp, rg};
