/* RONDO LAB のビルド。
   1) 生成表で templates/body.html の <!--@NAME--> を埋める
   2) 本文中の {{…}} トークンを計算値に置き換える（scripts/tokens.js）
   3) dist/draffia.html と notes/claims.md を書き出す */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const P = (...a) => path.join(ROOT, ...a);
const C = require('../src/core.js');
const {SETS} = require('../src/sets.js');
const CFG = require('../src/report.config.js');
const T = require('./tokens.js');
const E = C.E, JP = E.JP;

const fmtPct = (x) => x.toFixed(1);
function shortKO(ko) {
  if (!ko || ko.n === 0) return '効果なし';
  return ko.text.replace('確定', '確').replace('乱数', '乱').replace('発', '').replace('(', ' ').replace(')', '');
}
function koClass(ko) { if (!ko || ko.n !== 1) return ''; return ko.p >= 0.9999 ? 'k1' : 'kr'; }
function cell(r) {
  if (!r) return '<td class="num muted">—</td>';
  if (r.max === 0) return '<td class="num muted">無効</td>';
  return `<td class="num">${fmtPct(r.minPct)}–${fmtPct(r.maxPct)}%<span class="ko ${koClass(r.ko)}">${shortKO(r.ko)}</span></td>`;
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

/* 型（src/sets.js）から実数値と攻撃設定を作る */
const ST = Object.fromEntries(Object.entries(SETS).map(([k, s]) => [k, C.stats('draffia', s.nat, s.ev, s.iv)]));
const atkOpts = (id, extra) => Object.assign({st: ST[id], skin: SETS[id].skin, item: SETS[id].item || '', tera: SETS[id].tera || null, atkStage: SETS[id].atkStage || 0, stellar: true}, extra || {});
const KEYS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'], LETTER = {hp: 'H', atk: 'A', def: 'B', spa: 'C', spd: 'D', spe: 'S'};
const natJp = (id) => C.NAT[SETS[id].nat].jp;
const evStr = (id, keys) => KEYS.filter(k => SETS[id].ev[k] && (!keys || keys.includes(k))).map(k => LETTER[k] + SETS[id].ev[k]).join(' ') || '無振り';
const statLine = (id) => { const s = ST[id]; return `${s.hp}-${s.atk}-${s.def}-×-${s.spd}-${s.spe}`; };
const setSpe = (id) => SETS[id].speMul ? Math.floor(ST[id].spe * SETS[id].speMul) : ST[id].spe;
const skinBp = (mv) => E.pokeRound(C.DM[mv].bp * 4915 / 4096);
const sprite = () => { const b = fs.readFileSync(P('assets/draffia.png')); return `<img src="data:image/png;base64,${b.toString('base64')}" width="216" height="174" alt="ドラフィアの外観。白い体毛に金色の差し色、小さな翼と長い尾を持つ">`; };
const illust = () => { const b = fs.readFileSync(P('assets/draffia-sylveon.webp')); return `<img id="illust-obs" src="data:image/webp;base64,${b.toString('base64')}" width="1400" height="1074" loading="lazy" alt="花の咲く草むらで仰向けに寝転ぶニンフィアに、ドラフィアが目を細めて頬を寄せているイラスト">`; };
/* ---------- §8 記録庫（spec/lore.md から組み立てる。本文は依頼者の原文のまま） ---------- */
function archive() {
  const src = fs.readFileSync(P('spec/lore.md'), 'utf8').split('\n');
  const docs = []; let doc = null, sec = null;
  for (const raw of src) {
    if (raw.startsWith('## ')) { const [kind, title, note] = raw.slice(3).split('|').map(x => x.trim()); doc = {kind, title, note, secs: []}; docs.push(doc); sec = null; continue; }
    if (!doc) continue;
    if (raw.startsWith('### ')) { const [head, sub, badge] = raw.slice(4).split('|').map(x => x.trim()); sec = {head, sub, badge, lines: []}; doc.secs.push(sec); continue; }
    if (sec) sec.lines.push(raw.replace(/\s+$/, ''));
  }
  const KIND = {diary: '日記', report: '調査報告', notebook: '日記帳', essay: '手記', chart: 'カルテ', tale: '童話'};
  for (const d of docs) if (!KIND[d.kind]) throw new Error('spec/lore.md: 未知の種類 ' + d.kind);
  const groups = (lines) => { const g = []; let cur = []; for (const l of lines) { if (l.trim() === '') { if (cur.length) g.push(cur); cur = []; } else cur.push(l); } if (cur.length) g.push(cur); return g; };
  const para = (g, cls) => `<p${cls ? ` class="${cls}"` : ''}>${g.map(esc).join('<br>')}</p>`;
  const paras = (lines) => groups(lines).map(g => para(g)).join('');
  const sprite = `<img src="data:image/png;base64,${fs.readFileSync(P('assets/draffia.png')).toString('base64')}" width="144" height="116" alt="進化したばかりのドラフィア">`;
  let h = '<div class="arc-index">' + docs.map((d, i) => {
    const sub = d.kind === 'diary' ? `${KIND[d.kind]}・全${d.secs.length}回` : KIND[d.kind];
    const note = d.note || (d.kind === 'essay' || d.kind === 'tale' ? `『${d.secs[0].head}』` : d.secs[0].head);
    return `<button type="button" class="arc-card" data-jump="arc-${i + 1}"><span class="arc-no">ARC-${String(i + 1).padStart(2, '0')}・${sub}</span><b>${esc(d.title)}</b><span class="arc-note">${esc(note)}</span></button>`;
  }).join('') + '</div>';
  docs.forEach((d, i) => {
    h += `<h3 class="sub arc-anchor" id="arc-${i + 1}"><span class="n">8.${i + 1}</span>${esc(d.title)}</h3>`;
    if (d.kind === 'diary') {
      if (d.note) h += `<p class="arc-lead">${esc(d.note)}</p>`;
      h += '<ol class="timeline">' + d.secs.map(s => `<li class="entry${s.badge ? ' key' : ''}"><div class="when"><span class="d">${esc(s.sub || '')}</span><span class="k">${esc(s.head)}</span>${s.badge ? `<span class="ev">${esc(s.badge)}</span>` : ''}</div><div class="arc-text">${paras(s.lines)}${s.badge === '進化' ? `<figure class="arc-sprite">${sprite}<figcaption>図鑑「データがありません。未確認のポケモンです」</figcaption></figure>` : ''}</div></li>`).join('') + '</ol>';
    } else if (d.kind === 'report') {
      const [main, ...rest] = d.secs;
      h += `<article class="arc-doc report"><header><span class="arc-tag">REPORT</span><span class="stamp">受理<small>DRF-001</small></span></header><h4>${esc(main.head)}</h4><div class="arc-text">${paras(main.lines)}</div>`;
      for (const s of rest) h += `<div class="arc-memo"><span class="who">${esc(s.head)}${s.sub ? `（${esc(s.sub)}）` : ''}</span>${paras(s.lines)}</div>`;
      h += '</article>';
    } else if (d.kind === 'notebook') {
      for (const s of d.secs) h += `<article class="arc-doc notebook"><div class="nb-date">${esc(s.head)}</div><div class="arc-text">${paras(s.lines)}</div></article>`;
    } else if (d.kind === 'essay') {
      for (const s of d.secs) { const g = groups(s.lines); h += `<article class="arc-doc essay"><h4 class="essay-title">『${esc(s.head)}』</h4><div class="arc-text">${g.slice(0, -1).map(x => para(x)).join('')}${para(g[g.length - 1], 'pull')}</div></article>`; }
    } else if (d.kind === 'chart') {
      for (const s of d.secs) {
        const fields = []; for (const l of s.lines) { if (l.startsWith('- ')) { const t = l.slice(2), k = t.indexOf('：'); fields.push({label: t.slice(0, k), body: t.slice(k + 1).trim() ? [t.slice(k + 1).trim()] : []}); } else if (l.trim() && fields.length) fields[fields.length - 1].body.push(l.trim()); }
        h += `<article class="arc-doc chart"><header><span class="arc-tag">CHART</span><b>${esc(s.head)}</b></header><dl>${fields.map(f => `<dt>${esc(f.label)}</dt><dd>${f.body.map(b => `<p>${esc(b)}</p>`).join('')}</dd>`).join('')}</dl></article>`;
      }
    } else if (d.kind === 'tale') {
      for (const s of d.secs) h += `<article class="arc-doc tale"><img class="tale-art" data-copy-from="illust-obs" width="1400" height="1074" alt="草むらで寝転ぶニンフィアに、ドラフィアが頬を寄せているイラスト"><p class="tale-kicker">${esc(d.title)}</p><h4 class="tale-title">${esc(s.head)}</h4><div class="tale-text">${paras(s.lines)}</div></article>`;
    }
  });
  return h;
}
const typeChips = () => C.SP.draffia.t.map(t => `<span class="chip t-${t}">${JP[t]}</span>`).join(' ');
function tgt(key, extra) { const t = C.target(key); return Object.assign({sp: t.sp, st: t.st, final: t.final, defStage: t.defStage || 0, label: t.label}, extra || {}); }
const atk = (o) => C.drfAtk(o);
const MOVE_JP = {rondo: 'ロンド', doubleedge: 'すてみ', bodyslam: 'のしかかり', crunch: 'かみくだく', facade: 'からげんき', lastresort: 'とっておき', irontail: 'アイアンテール', trailblaze: 'くさわけ'};

/* ---------- radar ---------- */
function radar() {
  const labels = CFG.radar.map(r => r[0]), S = CFG.radar.map(r => r[1]), D = CFG.radar.map(r => r[2]);
  const n = labels.length, cx = 180, cy = 160, R = 108;
  const pt = (i, v) => { const a = -Math.PI / 2 + i * Math.PI * 2 / n; return [cx + Math.cos(a) * R * v / 5, cy + Math.sin(a) * R * v / 5]; };
  const aria = `性能プロファイルのレーダーチャート。シングルは${labels.map((l, i) => l + S[i]).join('、')}。ダブルは${labels.map((l, i) => l + D[i]).join('、')}。`;
  let s = `<svg viewBox="0 0 360 320" role="img" aria-label="${aria}">`;
  for (let k = 1; k <= 5; k++) s += `<polygon class="ring" points="${labels.map((_, i) => pt(i, k).map(x => x.toFixed(1)).join(',')).join(' ')}"/>`;
  labels.forEach((_, i) => { const [x, y] = pt(i, 5); s += `<line class="ax" x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`; });
  s += `<polygon class="ps" points="${S.map((v, i) => pt(i, v).map(x => x.toFixed(1)).join(',')).join(' ')}"/>`;
  s += `<polygon class="pd" points="${D.map((v, i) => pt(i, v).map(x => x.toFixed(1)).join(',')).join(' ')}"/>`;
  labels.forEach((l, i) => {
    const a = -Math.PI / 2 + i * Math.PI * 2 / n, x = cx + Math.cos(a) * (R + 20), y = cy + Math.sin(a) * (R + 20);
    const anchor = Math.abs(Math.cos(a)) < 0.2 ? 'middle' : (Math.cos(a) > 0 ? 'start' : 'end');
    const dy = Math.sin(a) < -0.5 ? -4 : (Math.sin(a) > 0.5 ? 12 : 4);
    s += `<text class="lbl" x="${x.toFixed(1)}" y="${(y + dy).toFixed(1)}" text-anchor="${anchor}">${l}</text>`;
    s += `<text class="val" x="${x.toFixed(1)}" y="${(y + dy + 13).toFixed(1)}" text-anchor="${anchor}">S${S[i]} / D${D[i]}</text>`;
  });
  return s + '</svg>';
}
function radarTable() {
  let h = '<div class="scroll"><table class="tbl compact"><thead><tr><th>項目</th><th class="num">シングル</th><th class="num">ダブル</th><th>根拠</th></tr></thead><tbody>';
  for (const [l, s, d, why] of CFG.radar) h += `<tr><th class="rowh">${l}</th><td class="num">${s.toFixed(1)}</td><td class="num">${d.toFixed(1)}</td><td>${why}</td></tr>`;
  return h + '</tbody></table></div>';
}

/* ---------- stat bars ---------- */
function statBars() {
  const base = C.SP.draffia.b, names = ['HP', '攻撃', '防御', '特攻', '特防', '素早さ'];
  const keys = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
  const lo = C.stats('draffia', 'hardy', {}), hi = C.stats('draffia', 'hardy', {hp: 252, atk: 252, def: 252, spa: 252, spd: 252, spe: 252});
  const top2 = [...base.slice(1)].sort((a, b) => b - a).slice(0, 2);
  let s = '<div class="bars">';
  keys.forEach((k, i) => {
    const top = k === 'hp' ? hi.hp : Math.floor(hi[k] * 1.1);
    const strong = k !== 'hp' && top2.includes(base[i]);
    s += `<div class="bar"><span class="k">${names[i]}</span><span class="b">${base[i]}</span><span class="track"><span class="fill${strong ? ' hi' : ''}" style="width:${Math.min(100, base[i] / 150 * 100).toFixed(1)}%"></span></span><span class="r">${lo[k]}–${top}</span></div>`;
  });
  s += `<div class="scale"><span></span><span></span><span class="ticks"><span>0</span><span>50</span><span>100</span><span>150</span></span><span></span></div>`;
  s += `<div class="total"><span>合計</span><span>${base.reduce((x, y) => x + y, 0)}</span></div></div>`;
  return s;
}

/* ---------- type chart (defending) ---------- */
function defChart() {
  const t = C.SP.draffia.t;
  const rows = [[4, '×4', 'v-bad'], [2, '×2', 'v-bad'], [0.5, '×½', 'v-good'], [0.25, '×¼', 'v-good'], [0, '×0', 'v-good']];
  return rows.map(([m, lab, cls]) => {
    const ts = E.TYPES.filter(a => E.eff(a, t) === m);
    return ts.length ? `<div class="chips"><span class="v ${cls}">${lab}</span>${ts.map(a => `<span class="chip t-${a}">${JP[a]}</span>`).join('')}</div>` : '';
  }).filter(Boolean).join('\n    ');
}

/* ---------- skin power table ---------- */
function skinTable() {
  const own = C.SP.draffia.t, sk = C.SP.draffia.skin, stab = own.includes(sk) ? 1.5 : 1, tera = own.includes(sk) ? 2 : 1.5;
  const n = (x) => Number.isInteger(x) ? String(x) : x.toFixed(1);
  const sv = (bp) => E.pokeRound(bp * 4915 / 4096);
  const rows = [
    ['doubleedge', '与ダメージの1/3反動'], ['bodyslam', 'まひ30%。反動なし'], [['facade', 'facadest'], '右は状態異常時。やけどの攻撃半減を受けない'],
    ['lastresort', '他の技をすべて使った後のみ'], ['quickattack', '優先度+1。先制技なのでテラスの威力60補正は受けない'],
  ];
  let h = `<div class="scroll" style="margin-top:16px"><table class="tbl"><thead><tr><th>技</th><th class="num">元の威力</th><th class="num">スキン後</th><th class="num">一致込み</th><th class="num">テラス${JP[sk]}</th><th>備考</th></tr></thead><tbody>`;
  for (const [mv, note] of rows) {
    const ms = Array.isArray(mv) ? mv : [mv], f = (fn) => ms.map(m => n(fn(C.DM[m].bp))).join(' / ');
    h += `<tr><th class="rowh">${C.DM[ms[0]].jp}</th><td class="num">${f(b => b)}</td><td class="num">${f(sv)}</td><td class="num">${f(b => sv(b) * stab)}</td><td class="num">${f(b => sv(b) * tera)}</td><td>${note}</td></tr>`;
  }
  const r = C.DM.rondo.bp, rs = C.SP.draffia.t.includes(C.DM.rondo.type) ? [1.5, 2] : [1, 1.5];
  h += `<tr><th class="rowh">${C.DM.rondo.jp}</th><td class="num">—</td><td class="num">${r}</td><td class="num">${n(r * rs[0])}</td><td class="num">${n(r * rs[1])}</td><td>優先度+${C.DM.rondo.pri}。妖・氷に抜群（比較用）</td></tr>`;
  return h + '</tbody></table></div>';
}

/* ---------- singles offense ---------- */
function singlesAtk() {
  const cols = [
    ['陽気ハチマキ<br><span class="muted">S-1</span>', 'S1'],
    ['意地ハチマキ<br><span class="muted">S-1 変形</span>', 'S1A'],
    ['陽気・持ち物なし<br><span class="muted">S-2 スカーフ・S-5 タスキ</span>', 'S2'],
    ['陽気珠 +1 テラス竜<br><span class="muted">S-3 竜舞後</span>', 'S3'],
  ];
  const groups = [
    [`ドラゴニックロンド（優先度+${C.DM.rondo.pri}）`, 'rondo', [
      ['flutter_cs'], ['flutter_cs', {tera: 'Normal'}, 'テラスノーマル'], ['chienpao_as', null, 'タスキ除く'], ['miraidon_cs'], ['miraidon_cs', {tera: 'Fairy'}, 'テラスフェアリー'],
      ['koraidon_as'], ['koraidon_as', {tera: 'Fire'}, 'テラス炎'], ['calyrexs_cs', {tera: 'Fairy'}, 'テラスフェアリー'], ['grimmsnarl_hb'], ['mimikyu_as'], ['zacianc_as'], ['calyrexi_ha']]],
    [`すてみタックル（スキン・威力${skinBp('doubleedge')}）`, 'doubleedge', [
      ['koraidon_as'], ['miraidon_h'], ['urshifur_as'], ['kyogre_cs'], ['calyrexs_cs'], ['dragonite_h'], ['ogerpon_as'], ['glimmora_cs', null, 'タスキ除く'],
      ['ursalunab_h'], ['landot_hb', null, 'いかく後', {atkDelta: -1}], ['hooh_hb'], ['gliscor_hb'], ['garganacl_hb'], ['tinglu_hb'], ['dondozo_hb', null, '竜舞後列はてんねんで±0', {unaware: true}]]],
    [`のしかかり（スキン・威力${skinBp('bodyslam')}・反動なし）`, 'bodyslam', [['koraidon_as'], ['miraidon_cs'], ['urshifur_as'], ['kyogre_cs'], ['glimmora_cs', null, 'タスキ除く'], ['ogerpon_as']]],
    ['かみくだく', 'crunch', [['calyrexs_cs'], ['gholdengo_h'], ['lunala_hb']]],
  ];
  let h = '<div class="scroll"><table class="tbl"><thead><tr><th>技 → 相手</th>' + cols.map(c => `<th class="num">${c[0]}</th>`).join('') + '</tr></thead><tbody>';
  for (const [gname, mv, rows] of groups) {
    h += `<tr class="grp"><td colspan="${cols.length + 1}">${gname}</td></tr>`;
    for (const [k, ex, note, mod] of rows) {
      const t = tgt(k, ex);
      h += `<tr><th class="rowh" style="white-space:normal">${esc(t.label)}${note ? `<br><span class="muted xs">${note}</span>` : ''}</th>`;
      for (const [, id] of cols) {
        const o = atkOpts(id, {move: mv, target: t});
        if (mod && mod.atkDelta) o.atkStage += mod.atkDelta;
        if (mod && mod.unaware) o.atkStage = 0;
        h += cell(atk(o));
      }
      h += '</tr>';
    }
  }
  return h + '</tbody></table></div><p class="cap" style="margin-top:8px"><b>表2-3</b>　割合は相手の最大HPに対するダメージ。緑は確定1発、黄は乱数1発。カイリューはマルチスケイル込み。</p>';
}

/* ---------- singles defense ---------- */
function singlesDef() {
  const rows = ['pao_icicle_lo', 'pao_icicle_none', 'pao_shard_lo', 'fm_moon_timid', 'fm_moon_specs', 'kor_outrage', 'kor_scale', 'kor_cc', 'kor_flare', 'mir_draco', 'mir_drift_specs',
    'cs_barrage', 'cs_barrage_specs', 'zac_pr', 'zac_bb', 'ursr_cc_band', 'ursr_ss_band', 'tinglu_eq', 'lando_eq', 'hooh_bb', 'dnite_es', 'ursb_bm', 'kyo_icebeam', 'kyo_spout', 'mimi_pr', 'glim_gem'];
  const s1 = ST.S1, s4 = ST.S4, bulk = ['hp', 'def', 'spd'];
  let h = `<div class="scroll"><table class="tbl"><thead><tr><th>相手の攻撃</th><th class="num">S-1 ${natJp('S1')} ${evStr('S1', bulk)}<br><span class="muted">${s1.hp}-${s1.def}-${s1.spd}</span></th><th class="num">S-4 ${natJp('S4')} ${evStr('S4', bulk)}<br><span class="muted">${s4.hp}-${s4.def}-${s4.spd}・物理はいかく込み</span></th></tr></thead><tbody>`;
  for (const k of rows) {
    const p = C.attack(k);
    const a = C.vsDrf(p, {st: s1});
    const b = C.vsDrf(p, {st: s4, intim: !!SETS.S4.intim});
    h += `<tr><th class="rowh" style="white-space:normal">${esc(p.label)}</th>${cell(a)}${cell(b)}</tr>`;
  }
  return h + '</tbody></table></div><p class="cap" style="margin-top:8px"><b>表2-4</b>　緑は確定で落ちる、黄は乱数で落ちる。それ以外は1発耐え。急所技（すいりゅうれんだ）はいかくを無視する。</p>';
}

/* ---------- dragon cheer ---------- */
function cheer() {
  const mir = C.stats('miraidon', 'modest', {hp: 4, spa: 252, spe: 252});
  const kor = C.stats('koraidon', 'adamant', {hp: 4, atk: 252, spe: 252});
  const pc = (r, hp) => { const s = E.summarize(r, hp); return `<td class="num">${fmtPct(s.minPct)}–${fmtPct(s.maxPct)}%<span class="ko ${koClass(s.ko)}">${shortKO(s.ko)}</span></td>`; };
  const tg = ['incin_hd', 'calyrexs_cs', 'rilla_ha', 'amoong_hb', 'calyrexi_ha', 'ironhands_ha', 'farigiraf_hb', 'kingambit_ha', 'zamazenta_hb'];
  let h = '<div class="scroll"><table class="tbl"><thead><tr><th>ミライドン りゅうせいぐん →</th><th class="num">メガネ<br><span class="muted">1発目</span></th><th class="num">メガネ<br><span class="muted">2発目（C-2）</span></th><th class="num">レンズ＋エール<br><span class="muted">1発目（急所）</span></th><th class="num">レンズ＋エール<br><span class="muted">2発目（急所）</span></th></tr></thead><tbody>';
  for (const k of tg) {
    const t = C.target(k), ef = E.eff('Dragon', C.SP[t.sp].t);
    const base = {bp: 130, atk: mir.spa, def: t.st.spd, stab: 6144, eff: ef, defStage: 0};
    const a = E.rolls(Object.assign({}, base, {atkMods: [6144, 5461]}));
    const b = E.rolls(Object.assign({}, base, {atkMods: [6144, 5461], atkStage: -2}));
    const c = E.rolls(Object.assign({}, base, {atkMods: [5461], crit: true}));
    const d = E.rolls(Object.assign({}, base, {atkMods: [5461], crit: true, atkStage: -2}));
    h += `<tr><th class="rowh" style="white-space:normal">${esc(t.label)}</th>${pc(a, t.st.hp)}${pc(b, t.st.hp)}${pc(c, t.st.hp)}${pc(d, t.st.hp)}</tr>`;
  }
  h += '</tbody></table></div><p class="cap" style="margin-top:8px"><b>表3-3</b>　ミライドン控えめC252、エレキフィールド下（ハドロンエンジン）。ザマゼンタ(王)は防御+1だが特防側なので影響なし。</p>';
  const tk = ['incin_hb', 'zacianc_as', 'urshifur_as', 'miraidon_h', 'calyrexi_ha', 'farigiraf_hb'];
  h += '<div class="scroll" style="margin-top:16px"><table class="tbl"><thead><tr><th>コライドン アクセルブレイク →</th><th class="num">いかく後（-1）<br><span class="muted">通常</span></th><th class="num">いかく後（-1）<br><span class="muted">レンズ＋エールで急所</span></th></tr></thead><tbody>';
  for (const k of tk) {
    const t = C.target(k), ef = E.eff('Fighting', C.SP[t.sp].t);
    const base = {bp: 100, bpMods: ef > 1 ? [5461] : [], atk: kor.atk, atkStage: -1, atkMods: [5461], def: t.st.def, defStage: t.defStage || 0, stab: 6144, eff: ef};
    h += `<tr><th class="rowh" style="white-space:normal">${esc(t.label)}</th>${pc(E.rolls(base), t.st.hp)}${pc(E.rolls(Object.assign({}, base, {crit: true})), t.st.hp)}</tr>`;
  }
  h += '</tbody></table></div><p class="cap" style="margin-top:8px"><b>表3-4</b>　コライドン意地A252、晴れ（ひひいろのこどう）。抜群時のアクセルブレイク補正込み。急所はいかくの-1を無視する。</p>';
  h += '<p class="prose small" style="margin-top:12px">1発目はメガネとほぼ同じ火力で、2発目以降はメガネ型の約2倍になる。拘りがないため、まもるとイナズマドライブを打ち分けられる。タケルライコのりゅうせいぐんも同じ理屈で毎ターン急所になり、急所判定の高い技を持つオリジンパルキア（あくうせつだん）はエールだけで確定急所になる。</p><p class="prose small" style="margin-top:6px">ただしエールは優先度0で、ドラフィア（いかく型はS{{stat D1 spe}}）は最速のミライドン（{{spe miraidon timid 252}}）より遅い。1ターン目のミライドンの攻撃には間に合わないため、急所の1発目は2ターン目になる（§3.4 D-2）。</p>';
  return h;
}

/* ---------- §3.5 輪舞の相棒比較（イーブイ系。種族値はこの表だけで使うので SP には入れない） ---------- */
const EEV_BASE = {
  eevee: [55, 55, 50, 45, 65, 55], vaporeon: [130, 65, 60, 110, 95, 65], jolteon: [65, 65, 60, 110, 95, 130], flareon: [65, 130, 60, 95, 110, 65],
  espeon: [65, 65, 60, 130, 95, 110], umbreon: [95, 65, 110, 60, 130, 65], leafeon: [65, 110, 130, 60, 65, 95], glaceon: C.SP.glaceon.b, sylveon: C.SP.sylveon.b,
};
const eevStats = (sp, nat, ev) => Object.fromEntries(KEYS.map((k, i) => [k, E.calcStat(EEV_BASE[sp][i], ev[k] || 0, 31, C.NAT[nat][k] || 1, k === 'hp')]));
const STORED = (n) => 20 + 20 * n;  // アシストパワー：上昇の合計段階 n
function eevees() {
  const SPC = {hp: 4, spa: 252, spe: 252}, PHY = {hp: 4, atk: 252, spe: 252};
  const rows = [
    {sp: 'sylveon', jp: 'ニンフィア', t: 'Fairy', ab: 'フェアリースキン', nat: 'modest', ev: SPC, mv: 'ハイパーボイス（全体）', bp: 90, type: 'Fairy', bpMods: [4915], spread: true, tg: ['miraidon_cs']},
    {sp: 'espeon', jp: 'エーフィ', t: 'Psychic', ab: 'マジックミラー', nat: 'timid', ev: SPC, mv: `アシストパワー（威力${STORED(6)}）`, bp: STORED(6), type: 'Psychic', tg: ['amoong_hb', 'miraidon_cs']},
    {sp: 'glaceon', jp: 'グレイシア', t: 'Ice', ab: 'アイスボディ', nat: 'modest', ev: SPC, mv: 'ふぶき（全体）', bp: 110, type: 'Ice', spread: true, tg: ['rilla_ha', 'miraidon_cs']},
    {sp: 'flareon', jp: 'ブースター', t: 'Fire', ab: 'もらいび', nat: 'adamant', ev: PHY, phys: true, mv: 'フレアドライブ', bp: 120, type: 'Fire', tg: ['zacianc_as', 'gholdengo_h']},
    {sp: 'vaporeon', jp: 'シャワーズ', t: 'Water', ab: 'ちょすい', nat: 'modest', ev: SPC, mv: 'だくりゅう（全体）', bp: 90, type: 'Water', spread: true, tg: ['incin_hd']},
    {sp: 'umbreon', jp: 'ブラッキー', t: 'Dark', ab: 'せいしんりょく', nat: 'modest', ev: {hp: 252, spa: 252}, mv: `アシストパワー（威力${STORED(6)}・不一致）`, bp: STORED(6), type: 'Psychic', tg: ['amoong_hb']},
    {sp: 'jolteon', jp: 'サンダース', t: 'Electric', ab: 'ちくでん', nat: 'modest', ev: SPC, mv: '10まんボルト', bp: 90, type: 'Electric', tg: ['kyogre_cs']},
    {sp: 'leafeon', jp: 'リーフィア', t: 'Grass', ab: 'ようりょくそ', nat: 'adamant', ev: PHY, phys: true, mv: 'リーフブレード', bp: 90, type: 'Grass', tg: ['urshifur_as']},
    {sp: 'eevee', jp: 'イーブイ', t: 'Normal', ab: 'てきおうりょく', nat: 'adamant', ev: PHY, phys: true, mv: 'とっておき', bp: 140, type: 'Normal', stab: 8192, tg: ['miraidon_cs']},
  ];
  const spe = {};
  let h = '<div class="scroll"><table class="tbl" id="tbl-eevees"><thead><tr><th>ポケモン</th><th class="num">素早さ<br><span class="muted">±0 → +2</span></th><th>+2の主力技</th><th>相手</th><th class="num">ダメージ</th></tr></thead><tbody>';
  for (const r of rows) {
    const st = eevStats(r.sp, r.nat, r.ev), n = r.tg.length;
    spe[r.sp] = [st.spe, E.boost(st.spe, 2)];
    const evs = KEYS.filter(k => r.ev[k]).map(k => LETTER[k] + r.ev[k]).join(' ');
    r.tg.forEach((k, i) => {
      const t = C.target(k);
      const res = E.summarize(E.rolls({bp: r.bp, bpMods: r.bpMods || [], atk: r.phys ? st.atk : st.spa, atkStage: 2, def: r.phys ? t.st.def : t.st.spd, defStage: r.phys ? (t.defStage || 0) : 0,
        stab: r.stab || (r.type === r.t ? 6144 : 4096), eff: E.eff(r.type, C.SP[t.sp].t), spread: !!r.spread, finalMods: t.final || []}), t.st.hp);
      const rs = n > 1 ? ` rowspan="${n}"` : '';
      h += '<tr>' + (i === 0 ? `<th class="rowh"${rs} style="white-space:normal">${r.jp} <span class="chip t-${r.t}">${JP[r.t]}</span><br><span class="muted xs">${r.ab}・${C.NAT[r.nat].jp} ${evs}</span></th><td class="num"${rs}>${st.spe} → ${E.boost(st.spe, 2)}</td><td${rs}>${r.mv}</td>` : '') +
        `<td style="white-space:normal">${esc(t.label)}</td>${cell(res)}</tr>`;
    });
  }
  h += '</tbody></table></div><p class="cap" style="margin-top:8px"><b>表3-2</b>　ロンド1回（A・C・S+2）の後。持ち物なし。全体技はダブルの補正（×0.75）込み。アシストパワーは上昇1段階ごとに威力+20で、A・C・S+2の6段階で' + STORED(6) + '。</p>';
  const s = (sp) => spe[sp][1];
  h += '<ul class="points small" style="margin-top:12px">' +
    `<li><b>ニンフィア</b>　本命の相方（§3.4 D-4）。+2のすばやさ${s('sylveon')}は最速の黒バドレックス（{{spe calyrexs timid 252}}）を抜き、フェアリースキンのハイパーボイス（全体）で竜・悪・格闘の禁止級にまとめて抜群を取る。単体技のドレインキッスで回復もできる。+2の確定数は§6.2 実験記録①、じゃくてんほけんとの組み合わせは§6.5 実験記録④。</li>` +
    `<li><b>エーフィ</b>　+2で${s('espeon')}と速く、アシストパワーはロンド1回で威力${STORED(6)}、2回で${STORED(12)}になる。単体技だが、モロバレル（HB特化）も確定1発。特性マジックミラーで、ちょうはつ・アンコール・キノコのほうしを跳ね返す。悪タイプ（ガオガエン・パオジアン・ドドゲザン）にはエスパー技が当たらない。</li>` +
    `<li><b>グレイシア</b>　全体技を持つブイズの中で最も火力が高く、+2のふぶきはゴリランダー（H252）も確定1発。竜・草・地面・飛行に抜群で、ミライドン・コライドン・ランドロスにまとめて通る。ゆきの外では命中70%で、鋼・炎・水には半減される。ロンドで撃つとじゃくてんほけんが発動する（§6.5 実験記録④）。</li>` +
    `<li><b>ブースター</b>　物理の相方。+2のフレアドライブは、ロンドが半減される鋼（ザシアン(王)・サーフゴー）を確定1発にし、ドラフィアと攻撃範囲が重ならない。特性もらいびで炎技を吸収する。反動があり、防御は${EEV_BASE.flareon[2]}と低い。</li>` +
    `<li><b>シャワーズ</b>　火力は控えめで、だくりゅう（全体）はガオガエン（HD特化）に乱数1発止まり。HP${EEV_BASE.vaporeon[0]}の耐久と、特性ちょすいでカイオーガのしおふきを吸収できる点で場に残る。</li>` +
    `<li><b>ブラッキー</b>　攻撃役ではなく、上昇を運ぶ役。特性せいしんりょくでいかくとねこだましの怯みを受けず、バークアウトで相手のとくこうを下げ、バトンタッチでA・C・S+2を控えに渡す。+2でもすばやさは${s('umbreon')}と遅いが、タイプ不一致のアシストパワーでモロバレル（HB特化）を確定1発にする。</li>` +
    `<li><b>サンダース・リーフィア・イーブイ</b>　サンダースは+2で${s('jolteon')}と最も速いが、ニンフィアの+2（${s('sylveon')}）でも最速の黒バドレックスを抜けるため差が生きにくく、でんき技は竜に半減される。リーフィアのリーフブレードは連撃ウーラオスを確定1発にするが、くさ技も竜・鋼・炎・飛行に半減される。イーブイはてきおうりょくのとっておきが強いが、ほかの技をすべて使うまで撃てない。</li></ul>` +
    '<p class="prose small" style="margin-top:8px">相方の本命はニンフィアのまま。鋼が重い構築ではブースター、相手のいかく・ねこだましが重い構築ではブラッキーが候補になる。</p>';
  return h;
}

/* ---------- speed ---------- */
const SPEED_LIST = [
  ['黒バドレックス', 'calyrexs', 'timid', 252], ['ザシアン(王)', 'zacianc', 'jolly', 252], ['コライドン', 'koraidon', 'jolly', 252], ['ミライドン', 'miraidon', 'timid', 252],
  ['ハバタクカミ', 'fluttermane', 'timid', 252], ['パオジアン', 'chienpao', 'jolly', 252], ['ムゲンダイナ', 'eternatus', 'timid', 252], ['ザマゼンタ(王)', 'zamazentac', 'jolly', 252],
  ['エルフーン', 'whimsicott', 'timid', 252], ['トルネロス', 'tornadus', 'timid', 252], ['オーガポン', 'ogerpon', 'jolly', 252], ['化身ランドロス', 'landoi', 'timid', 252],
  ['イーユイ', 'chiyu', 'timid', 252], ['連撃ウーラオス', 'urshifur', 'jolly', 252], ['ルナアーラ', 'lunala', 'timid', 252], ['ミミッキュ', 'mimikyu', 'jolly', 252],
  ['グライオン', 'gliscor', 'jolly', 252], ['霊獣ランドロス', 'landot', 'jolly', 252], ['カイオーガ', 'kyogre', 'timid', 252], ['ホウオウ', 'hooh', 'jolly', 252],
  ['キラフロル', 'glimmora', 'timid', 252], ['ゴリランダー', 'rillaboom', 'jolly', 252], ['カイリュー', 'dragonite', 'jolly', 252], ['タケルライコ', 'ragingbolt', 'timid', 252],
  ['ガオガエン', 'incineroar', 'hardy', 252], ['イエッサン♀（最遅）', 'indeedeef', 'sassy', 0, 0], ['リキキリン（最遅）', 'farigiraf', 'sassy', 0, 0],
  ['白バドレックス（最遅）', 'calyrexi', 'brave', 0, 0], ['モロバレル（最遅）', 'amoonguss', 'sassy', 0, 0]
].map(([n, sp, nat, ev, iv]) => [n, C.stats(sp, nat, {spe: ev}, iv === 0 ? {spe: 0} : {}).spe]).sort((a, b) => b[1] - a[1]);
function speedTable() {
  const list = SPEED_LIST.concat([['ニンフィア', C.stats('sylveon', 'hardy', {spe: 252}).spe]]);
  const jolly = C.stats('draffia', 'jolly', {spe: 252}).spe, neutral = C.stats('draffia', 'hardy', {spe: 252}).spe, none = C.stats('draffia', 'hardy', {}).spe;
  const rows = [[Math.floor(jolly * 1.5), '最速スカーフ ／ 最速竜舞+1'], [jolly, '最速'], [neutral, '準速'], [none, '無振り']];
  const grp = (arr) => { const m = new Map(); for (const [n, s] of arr) m.set(s, (m.get(s) || []).concat(n)); return [...m.entries()]; };
  let h = '<div class="scroll"><table class="tbl compact spd"><thead><tr><th class="num">実数値</th><th>調整</th><th>抜ける相手（直下の3段）</th><th>同速・抜かれる相手</th></tr></thead><tbody>';
  for (const [s, lab] of rows) {
    const glab = (v, ns) => `${ns.join('・')}（${v}）`.replace(/（最遅）（(\d+)）/g, '（最遅 $1）');
    const below = grp(list.filter(([, v]) => v < s).sort((a, b) => b[1] - a[1])).slice(0, 3).map(([v, ns]) => glab(v, ns)).join('、');
    const tie = list.filter(([, v]) => v === s).map(([n]) => n);
    const above = grp(list.filter(([, v]) => v > s).sort((a, b) => a[1] - b[1])).slice(0, 1).map(([v, ns]) => `${glab(v, ns)}に抜かれる`);
    const side = [tie.length ? `${tie.join('・')}と同速` : '', ...above].filter(Boolean).join('。') || '—';
    h += `<tr><td class="num">${s}</td><td>${lab}</td><td>${below || '—'}</td><td>${side}</td></tr>`;
  }
  return h + '</tbody></table></div><p class="cap" style="margin-top:8px"><b>表4-1</b>　相手は使用率上位の一般的な最速・準速（トリル型は最遅）に、ニンフィア（無補正S252）を加えたもの。スカーフ等の補正は含まない。</p>';
}

/* ---------- tera matrix ---------- */
function teraMatrix() {
  const own = C.SP.draffia.t;
  const rows = [[own, own.map(t => JP[t]).join('/') + '（元）'], ['Steel', 'はがね'], ['Water', 'みず'], ['Fairy', 'フェアリー'], ['Fire', 'ほのお'], ['Ghost', 'ゴースト'], ['Normal', 'ノーマル']];
  const cols = [['Ice', 'ランス・つらら'], ['Fairy', 'ムーンフォース'], ['Dragon', 'りゅうせいぐん'], ['Ghost', 'アストラルビット'], ['Fighting', 'インファイト'], ['Water', 'しおふき'],
    ['Electric', 'イナズマドライブ'], ['Fire', 'フレアドライブ'], ['Dark', 'はたきおとす'], ['Normal', 'ねこだまし'], ['Ground', 'じしん'], ['Steel', 'きょじゅうざん']];
  const cls = (v) => v === 0 ? 'x0' : v === 0.25 ? 'x025' : v === 0.5 ? 'x05' : v === 1 ? 'x1' : v === 2 ? 'x2' : 'x4';
  const lab = (v) => v === 0 ? '0' : v === 0.25 ? '¼' : v === 0.5 ? '½' : String(v);
  let h = '<div class="scroll"><table class="tbl mx compact"><thead><tr><th>テラス</th>' + cols.map(([t, m]) => `<th class="num"><span class="chip t-${t}">${JP[t]}</span><br><span class="muted" style="font-weight:500">${m}</span></th>`).join('') + '<th class="num">弱点数</th></tr></thead><tbody>';
  for (const [t, n] of rows) {
    let weak = 0;
    h += `<tr><th class="rowh">${n}</th>` + cols.map(([a]) => { const v = E.eff(a, Array.isArray(t) ? t : [t]); if (v > 1) weak++; return `<td class="num ${cls(v)}">${lab(v)}</td>`; }).join('') + `<td class="num">${weak}</td></tr>`;
  }
  return h + '</tbody></table></div><p class="cap" style="margin-top:8px"><b>表3-5</b>　レギュIで頻出する攻撃技のタイプに対する被ダメージ倍率。弱点数は表の12技のうち抜群になる数。</p>';
}

/* ---------- training ---------- */
function li(label, r) {
  if (!r) return '';
  return `<li><span>${label}</span><span class="mono nowrap">${r.max === 0 ? '無効' : `${fmtPct(r.minPct)}–${fmtPct(r.maxPct)}%　${r.ko.text}`}</span></li>`;
}
function trainCard(no, code, name, id, extraKv, intent, lists) {
  const kv = [['性格', natJp(id)], ['努力値', evStr(id)], ['実数値', statLine(id)]].concat(extraKv);
  let h = `<h3 class="sub"><span class="n">${no}</span>${code}　${name}</h3><div class="cols"><div class="panel stack" style="gap:12px"><dl class="kv">`;
  for (const [k, v] of kv) h += `<dt>${k}</dt><dd${/実数値|努力値/.test(k) ? ' class="mono"' : ''}>${v}</dd>`;
  h += `</dl><div class="prose small">${intent}</div></div><div class="panel stack" style="gap:14px">`;
  for (const [title, items] of lists) h += `<div><h4 style="margin:0 0 6px">${title}</h4><ul class="calclist">${items.join('')}</ul></div>`;
  return h + '</div></div>';
}
function training() {
  const L = (id, mv, k, ex, more, note) => li(`${MOVE_JP[mv]} → ${tgt(k).label}${note ? '・' + note : ''}`, atk(atkOpts(id, Object.assign({move: mv, target: tgt(k, ex)}, more || {}))));
  const D = (id, k, opt, note) => { const p = C.attack(k); return li(`${p.label}${note ? '（' + note + '）' : ''}`, C.vsDrf(p, Object.assign({st: ST[id], intim: !!SETS[id].intim}, opt || {}))); };
  let h = '';
  h += trainCard('4.1', 'S-1', '竜皮ハチマキ', 'S1', [['持ち物', 'こだわりハチマキ']],
    '<p>攻撃と素早さに全振り。S{{stat S1 spe}}は、最速の{{spvs S1 urshifur/jolly chiyu/timid landoi/timid ogerpon/jolly tornadus/timid}}。</p><p>意地にすると、コライドン（H4）へのロンドは{{dmg S1 rondo koraidon_as ko}}から{{dmg S1A rondo koraidon_as ko}}になる。代わりにS{{stat S1A spe}}となり、最速の{{spvs S1A urshifur/jolly lunala/timid}}。上位のウーラオスに先手を取れる陽気を基本とした。</p>',
    [['与ダメージ（陽気ハチマキ）', [
      L('S1', 'rondo', 'flutter_cs'), L('S1', 'rondo', 'flutter_cs', {tera: 'Normal'}, null, 'テラスノーマル'), L('S1', 'rondo', 'chienpao_as'),
      L('S1', 'rondo', 'miraidon_cs'), L('S1', 'rondo', 'koraidon_as'), L('S1', 'doubleedge', 'urshifur_as'),
      L('S1', 'doubleedge', 'kyogre_cs'), L('S1', 'doubleedge', 'calyrexs_cs'), L('S1', 'crunch', 'calyrexs_cs'), L('S1', 'doubleedge', 'hooh_hb')]],
     ['意地ハチマキにした場合', [L('S1A', 'rondo', 'koraidon_as'), L('S1A', 'rondo', 'miraidon_h'), L('S1A', 'doubleedge', 'tinglu_hb')]],
     [`被ダメージ（${evStr('S1', ['hp', 'def', 'spd'])}）`, [D('S1', 'kor_outrage'), D('S1', 'cs_barrage'), D('S1', 'fm_moon_timid'), D('S1', 'pao_shard_lo'), D('S1', 'ursr_cc_band')]]]);
  h += trainCard('4.2', 'S-2', '竜皮スカーフ', 'S2', [['持ち物', `こだわりスカーフ（S${setSpe('S2')}）`]],
    '<p>S{{setspe S2}}（{{stat S2 spe}}×1.5）は、最速の{{spvs S2 calyrexs/timid zacianc/jolly koraidon/jolly}}。素早さを削る理由がないため、こちらも陽気AS。</p><p>持ち物で火力が上がらないぶん、ロンドは削り役に回り、すてみとかみくだくで倒す。</p>',
    [['与ダメージ（陽気・持ち物補正なし）', [L('S2', 'crunch', 'calyrexs_cs'), L('S2', 'doubleedge', 'koraidon_as'), L('S2', 'doubleedge', 'miraidon_cs'), L('S2', 'rondo', 'flutter_cs'), L('S2', 'rondo', 'chienpao_as'), L('S2', 'doubleedge', 'chienpao_as'), L('S2', 'doubleedge', 'kyogre_cs'), L('S2', 'rondo', 'zacianc_as')]]]);
  h += trainCard('4.3', 'S-3', '竜舞アタッカー', 'S3', [['持ち物', 'いのちのたま'], ['テラス', 'ドラゴン']],
    '<p>1回積めばS{{setspe S3 +1}}で全抜きの準備が整う。火力の要は珠とテラス竜で、すてみは実質威力{{bp doubleedge skin x2}}×1.3倍になる。</p><p>ヘイラッシャとドオーのてんねんには積みが通らない（下表のヘイラッシャは積みなしの値）。</p>',
    [['与ダメージ（+1・珠・テラス竜）', [
      L('S3', 'doubleedge', 'hooh_hb'), L('S3', 'doubleedge', 'gliscor_hb'), L('S3', 'doubleedge', 'garganacl_hb'),
      L('S3', 'doubleedge', 'tinglu_hb'), L('S3', 'doubleedge', 'kingambit_ha'), L('S3', 'doubleedge', 'dondozo_hb', null, {atkStage: 0}, 'てんねん'),
      L('S3', 'rondo', 'zacianc_as'), L('S3', 'crunch', 'gholdengo_h')]]]);
  h += trainCard('4.4', 'S-4', 'いかく起点作り', 'S4', [['持ち物', 'たべのこし'], ['回復', `ねがいごと ${Math.floor(ST.S4.hp / 2)}`]],
    '<p>HB特化。いかくと合わせて物理禁止級の主力技を1発耐え、あくびとロンドで退く。特防は無振りなので、特殊アタッカーの前には出さない。</p><p>Sは無振り{{stat S4 spe}}。いかく版ロンドは優先度+1で退くので、すばやさに振る必要がない。</p>',
    [['被ダメージ（物理はいかく込み）', [D('S4', 'zac_pr'), D('S4', 'zac_bb'), D('S4', 'pao_icicle_lo'), D('S4', 'kor_outrage'), D('S4', 'kor_scale'),
      D('S4', 'kor_cc'), D('S4', 'ursr_cc_band'), D('S4', 'ursr_ss_band', null, '急所でいかく無視'), D('S4', 'lando_eq'), D('S4', 'hooh_bb')]],
     ['被ダメージ（特殊・参考）', [D('S4', 'cs_barrage'), D('S4', 'fm_moon_timid'), D('S4', 'kyo_icebeam')]]]);
  h += trainCard('4.5', 'S-5', '竜皮タスキ', 'S5', [['持ち物', 'きあいのタスキ']],
    '<p>配分はS-1と同じ陽気AS。タスキは満タンのときだけ働くので、先発に置き、相手の1発を耐えてから優先度+2のロンドで返す。</p><p>すてみタックルは入れない。こちらが先に動いてすてみの反動を受けると、HPが減ってタスキが働かなくなるためである。代わりに反動のないのしかかり（威力{{bp bodyslam skin}}）を使う。</p><p>連続技とステルスロックには弱い。コライドンのスケイルショットは{{hit S5 kor_scale ko}}で、タスキの上から倒される。</p>',
    [['与ダメージ（陽気・持ち物補正なし）', [
      L('S5', 'rondo', 'flutter_cs'), L('S5', 'rondo', 'chienpao_as'), L('S5', 'rondo', 'mimikyu_as'), L('S5', 'rondo', 'dragonite_h'), L('S5', 'rondo', 'dragonite_h', {final: null}, null, '2発目（マルチスケイルなし）'),
      L('S5', 'rondo', 'koraidon_as'), L('S5', 'rondo', 'miraidon_cs'), L('S5', 'crunch', 'calyrexs_cs'), L('S5', 'bodyslam', 'miraidon_cs'), L('S5', 'bodyslam', 'koraidon_as'), L('S5', 'bodyslam', 'kyogre_cs')]],
     [`被ダメージ（${evStr('S5', ['hp', 'def', 'spd'])}・タスキで耐えて返す相手）`, [D('S5', 'pao_icicle_none'), D('S5', 'cs_barrage'), D('S5', 'dnite_outrage'), D('S5', 'mimi_pr')]],
     ['タスキの上から倒される技', [D('S5', 'kor_scale')]]]);
  h += trainCard('4.6', 'D-1・D-2', 'いかくロンド／竜の加護', 'D1', [['持ち物', 'オボン／マント／ハバン／メンタルハーブ']],
    '<p>Dはハバタクカミのムーンフォース（{{hit D1 fm_moon_timid surv}}）を耐えるライン。ダブルの環境は特殊の全体技が多く、いかくで補えない側を厚くしている。残りのBで、いかく込みのタスキのパオジアンのつららおとし（{{hit D1 pao_icicle_none surv}}）、ハチマキのウーラオスのインファイト（{{hit D1 ursr_cc_band surv}}）、ザマゼンタ(王)のボディプレス（いかくは効かない、{{hit D1 zama_bp_d surv}}）を耐える。白バドレックスのブリザードランス（全体）も、いかく込みなら{{hit D1 ci_lance_d surv}}。</p><p>クリアチャームの白バドレックスにはいかくが効かず、ランスは{{hit D1 ci_lance_d nointim ko}}。テラスフェアリーのメガネミライドンのマジカルシャイン（全体）も{{hit D1 mir_gleam_tf_d ko}}で、特防に振り切っても耐えられない。どちらもテラスはがねなら、ランスは{{hit D1 ci_lance_d nointim tera=Steel pct}}、マジカルシャインは{{hit D1 mir_gleam_tf_d tera=Steel pct}}に下がる。</p><p>パオジアンの珠つららおとしはいかく込みでも{{hit D1 pao_icicle_lo full}}。パオジアンにはテラスはがね・みずで対応する。</p>',
    [['被ダメージ（特殊）', [D('D1', 'fm_moon_timid'), D('D1', 'fm_gleam_d'), D('D1', 'mir_gleam_specs_d'), D('D1', 'mir_gleam_tf_d'), D('D1', 'cs_barrage_specs_d'), D('D1', 'kyo_spout_d'), D('D1', 'kyo_icebeam'),
      D('D1', 'mir_draco', {haban: true}, 'ハバンのみ'), D('D1', 'bolt_draco_d', {haban: true}, 'ハバンのみ'), D('D1', 'lunala_mg_d')]],
     ['被ダメージ（物理・いかく込み）', [D('D1', 'ci_lance_d'), D('D1', 'ci_lance_d', {intim: false}, 'クリアチャーム'), D('D1', 'pao_icicle_none'), D('D1', 'zama_bp_d', null, 'いかく無効'), D('D1', 'ursr_cc_band'), D('D1', 'kor_cc'),
      D('D1', 'incin_knock_d'), D('D1', 'ursaluna_facade_d'), D('D1', 'pao_icicle_lo')]]]);
  const hh = (mv, k) => L('D3', mv, k, null, {hh: true}, 'てだすけ');
  h += trainCard('4.7', 'D-3', '竜皮アタッカー', 'D3', [['持ち物', 'クリアチャーム']],
    '<p>クリアチャームは火力が上がらない代わりに、ガオガエンとランドロスのいかくを無効化する。いかく1回で火力は2/3になるため、ダブルでは珠より安定する。</p><p>てだすけを受けたロンドは、{{kolist D3 rondo miraidon_cs whims_h koraidon_as hh}}。</p>',
    [['与ダメージ（陽気・補正なし）', [L('D3', 'rondo', 'flutter_cs'), L('D3', 'rondo', 'chienpao_as'), L('D3', 'rondo', 'whims_h'), L('D3', 'rondo', 'grimmsnarl_hb'), L('D3', 'doubleedge', 'incin_hb'), L('D3', 'doubleedge', 'incin_hb', null, {atkStage: -1}, 'いかく後'),
      L('D3', 'doubleedge', 'rilla_ha'), L('D3', 'doubleedge', 'urshifur_as'), L('D3', 'doubleedge', 'tornadus_h'), L('D3', 'doubleedge', 'amoong_hb'), L('D3', 'crunch', 'calyrexs_cs'), L('D3', 'crunch', 'lunala_hb')]],
     ['てだすけ込み', [hh('rondo', 'miraidon_cs'), hh('rondo', 'koraidon_as'), hh('rondo', 'whims_h'), hh('rondo', 'bolt_h'), hh('rondo', 'calyrexi_ha')]]]);
  const SUP = ST.D4S;
  h += trainCard('4.8', 'D-4', '輪舞ブイズ', 'D4', [['持ち物', 'おんみつマント']],
    '<p>D-3と同じ陽気AS。持ち物はおんみつマントで、ねこだましでロンド（と隣のイーブイ系への上昇）を止められないことを優先した。</p><p>ロンドで隣の味方を撃っても上昇は起きる。じゃくてんほけんを持ったニンフィアかグレイシアを撃てば、ほけんと合わせてA・C+4・S+2になる。この型のロンドはニンフィア（H252 C252）に{{dmg D4 rondo sylveon_hc pct}}なので、味方撃ちを主に使うなら、こうげきを下げた補助型（おだやか・こうげきの個体値0、A{{stat D4S atk}}）にする。グレイシアは防御が高く、ゆきの下ではさらに1.5倍になる。味方の配分ごとの計算と、+4の火力は§6.5 実験記録④。</p>',
    [['与ダメージ（陽気・補正なし）', [L('D4', 'rondo', 'flutter_cs'), L('D4', 'rondo', 'chienpao_as'), L('D4', 'rondo', 'whims_h'), L('D4', 'rondo', 'grimmsnarl_hb'), L('D4', 'rondo', 'miraidon_cs'), L('D4', 'rondo', 'calyrexi_ha')]],
     ['味方へのロンド（じゃくてんほけん）', [L('D4', 'rondo', 'sylveon_hc'), L('D4', 'rondo', 'sylveon_hc', null, {st: SUP}, '補助型（おだやか・こうげきの個体値0）'),
      L('D4', 'rondo', 'glaceon_hc'), L('D4', 'rondo', 'glaceon_hc', {snow: true}, null, 'ゆき'), L('D4', 'rondo', 'glaceon_hc', {snow: true}, {st: SUP}, '補助型・ゆき')]]]);
  return h;
}

/* ---------- experiments ---------- */
function expLR() {
  const cols = [['すてみ +1', 'doubleedge', 1], ['とっておき +1', 'lastresort', 1], ['すてみ ±0', 'doubleedge', 0], ['とっておき ±0', 'lastresort', 0]];
  const tg = ['tinglu_hb', 'dondozo_hb', 'hooh_hb', 'garganacl_hb', 'gliscor_hb', 'kingambit_ha', 'incin_hb'];
  let h = '<div class="scroll"><table class="tbl"><thead><tr><th>相手（陽気・珠・テラス竜）</th>' + cols.map(c => `<th class="num">${c[0]}</th>`).join('') + '</tr></thead><tbody>';
  for (const k of tg) {
    const t = tgt(k);
    h += `<tr><th class="rowh" style="white-space:normal">${esc(t.label)}</th>` + cols.map(([, mv, s]) => cell(atk(atkOpts('S3', {atkStage: k === 'dondozo_hb' ? 0 : s, move: mv, target: t})))).join('') + '</tr>';
  }
  return h + '</tbody></table></div><p class="cap" style="margin-top:8px"><b>表6-6</b>　ようき A252・いのちのたま・テラスドラゴンの S-3 で比較。</p><p class="prose small" style="margin-top:10px">スキンのとっておきは威力{{bp lastresort skin}}で、すてみ（{{bp doubleedge skin}}）より約17%強く反動もない。ただし覚えている他の技をすべて1回ずつ使うまで撃てない。「りゅうのまい／とっておき」の2技構成なら2ターン目から撃てるが、先制ロンドを失う。テラス竜+1のとっておきはディンルー（HB特化）に{{dmg S3 lastresort tinglu_hb full}}。ヘイラッシャ行はてんねんのため+1列も±0で計算。</p>';
}
function expFacade() {
  const tg = ['koraidon_as', 'miraidon_cs', 'chienpao_as', 'urshifur_as', 'incin_hd', 'rilla_ha', 'amoong_hb', 'flutter_cs'];
  let h = `<div class="scroll"><table class="tbl"><thead><tr><th>相手（陽気A252）</th><th class="num">からげんき<br><span class="muted">状態異常・${skinBp('facadest')}</span></th><th class="num">すてみ<br><span class="muted">状態異常なし</span></th><th class="num">ロンド<br><span class="muted">やけど</span></th><th class="num">ロンド<br><span class="muted">もうどく</span></th></tr></thead><tbody>`;
  for (const k of tg) {
    const t = tgt(k);
    h += `<tr><th class="rowh" style="white-space:normal">${esc(t.label)}</th>${cell(atk(atkOpts('AS', {move: 'facade', statused: true, burn: true, target: t})))}${cell(atk(atkOpts('AS', {move: 'doubleedge', target: t})))}${cell(atk(atkOpts('AS', {move: 'rondo', burn: true, target: t})))}${cell(atk(atkOpts('AS', {move: 'rondo', target: t})))}</tr>`;
  }
  return h + '</tbody></table></div><p class="cap" style="margin-top:8px"><b>表6-7</b>　ようき A252・持ち物なし。からげんきは状態異常時の威力で計算。</p><p class="prose small" style="margin-top:10px">からげんきはやけどでも威力が落ちず、スキンで{{bp facadest skin}}になる。すてみより約17%強く反動もない。眠り・まひにならないため、ダブルのキノコのほうし（モロバレル・ドーブル）とあくびを無視できる。</p><p class="prose small" style="margin-top:6px">ただしかえんだまはロンドの威力も半減させ、ハバタクカミへのロンドは{{dmg AS rondo flutter_cs burn full}}まで落ちる。どくどくだまならロンドは落ちないが、毒のダメージが1/16、2/16、3/16と増えていく。ロンドを主力にするなら毒、すてみの代わりとして使い切るなら火傷が向く。</p>';
}
function expSyl() {
  const syl = C.stats('sylveon', 'modest', {hp: 4, spa: 252, spe: 252});
  const s0 = C.stats('sylveon', 'modest', {hp: 252, spa: 252}).spe, s1 = syl.spe, s2 = C.stats('sylveon', 'timid', {hp: 4, spa: 252, spe: 252}).spe;
  let h = '<div class="cols"><div class="scroll"><table class="tbl compact"><thead><tr><th>ニンフィアの配分</th><th class="num">素早さ</th><th class="num">ロンド後（+2）</th><th>抜ける相手</th></tr></thead><tbody>';
  const beat = (s) => { const b = SPEED_LIST.filter(([, v]) => v < s); return b.length === SPEED_LIST.length ? `${b[0][0]}（${b[0][1]}）を含む一覧のすべて` : b.length ? `${b[0][0]}（${b[0][1]}）まで` : '—'; };
  h += `<tr><td>無振り</td><td class="num">${s0}</td><td class="num">${E.boost(s0, 2)}</td><td>${beat(E.boost(s0, 2))}</td></tr>`;
  h += `<tr><td>無補正S252</td><td class="num">${s1}</td><td class="num">${E.boost(s1, 2)}</td><td>${beat(E.boost(s1, 2))}</td></tr>`;
  h += `<tr><td>おくびょうS252</td><td class="num">${s2}</td><td class="num">${E.boost(s2, 2)}</td><td>${beat(E.boost(s2, 2))}</td></tr>`;
  h += '</tbody></table></div>';
  h += '<div class="panel stack" style="gap:8px"><h4 style="margin:0">ロンドがブイズに渡す能力上昇</h4><ul class="points small">' +
    '<li><b>スキン版</b>：攻撃が成功するたびに、隣のイーブイ系のA・C・S+2。優先度+' + C.DM.rondo.pri + 'で先に動くため、同じターンの味方の技から乗る。</li>' +
    '<li><b>いかく版</b>：隣のイーブイ系のA・C・S+2（変化技なので防がれにくい）。ドラフィアは退き、後から出るイーブイ系はA+1・C+1・S+2。</li>' +
    '<li><b>シングル</b>：隣がいないため、いかく版で後から出るイーブイ系のA+1・C+1・S+2だけが残る。</li>' +
    '<li><b>バトンタッチ</b>：イーブイ系はバトンタッチを覚えるので、受け取った上昇を控えに引き継げる。</li></ul></div></div>';
  const tg = ['koraidon_as', 'urshifur_as', 'chienpao_as', 'miraidon_cs', 'ironhands_ha', 'ogerpon_as', 'rilla_ha', 'tornadus_h', 'calyrexs_cs', 'farigiraf_hb', 'incin_hd', 'calyrexi_ha', 'kingambit_ha', 'zamazenta_hb', 'zacianc_as', 'gholdengo_h'];
  const cols = [['±0', 0, 'ロンドなし'], ['+1', 1, 'いかく版で後から着地'], ['+2', 2, 'ロンド1回'], ['+4', 4, 'ロンド2回']];
  const ko1 = {}; cols.forEach(([, st]) => { ko1[st] = []; });
  h += `<div class="scroll" style="margin-top:16px"><table class="tbl"><thead><tr><th>ハイパーボイス（全体）→<br><span class="muted">ニンフィア 控えめC252・持ち物なし</span></th>${cols.map(([l, , n]) => `<th class="num">C${l}<br><span class="muted">${n}</span></th>`).join('')}</tr></thead><tbody>`;
  for (const k of tg) {
    const t = C.target(k), ef = E.eff('Fairy', C.SP[t.sp].t);
    h += `<tr><th class="rowh" style="white-space:normal">${esc(t.label)}</th>`;
    for (const [, st] of cols) {
      const s = E.summarize(E.rolls({bp: 90, bpMods: [4915], atk: syl.spa, atkStage: st, def: t.st.spd, defStage: 0, stab: 6144, eff: ef, spread: true, finalMods: t.final || []}), t.st.hp);
      if (s.ko && s.ko.n === 1 && s.ko.p >= 0.9999) ko1[st].push(C.SP[t.sp].jp);
      h += `<td class="num">${fmtPct(s.minPct)}–${fmtPct(s.maxPct)}%<span class="ko ${koClass(s.ko)}">${shortKO(s.ko)}</span></td>`;
    }
    h += '</tr>';
  }
  const newly = ko1[2].filter(n => !ko1[0].includes(n));
  h += '</tbody></table></div><p class="cap" style="margin-top:8px"><b>表6-1</b>　フェアリースキン（威力×1.2）・タイプ一致・ダブルの全体技補正（×0.75）込み。「抜ける相手」は使用率上位の一般的な最速・準速のうち、+2後の素早さより遅い最も速い相手。</p>';
  h += `<p class="prose small" style="margin-top:10px">ロンド1回（+2）で、確定1発の相手に${newly.join('・')}が加わる。持ち物なしでもこの火力で、+2のすばやさ（無補正S252で${E.boost(s1, 2)}）は一覧のすべてを抜く。ロンド2回（+4）では${ko1[4].filter(n => !ko1[2].includes(n)).join('・') || '新たな確定1発はない'}${ko1[4].filter(n => !ko1[2].includes(n)).length ? 'も確定1発になる' : ''}。残る壁は鋼と炎（ガオガエン・ザマゼンタ・ザシアン・サーフゴー）で、ここはドラフィアのロンドも通りにくい。</p>`;
  h += '<p class="prose small" style="margin-top:6px">止め方は5つある。①サイコフィールド（イエッサン♀）・しっぽアーマー（リキキリン）・まもるで攻撃版ロンドを防ぐ。接地した相手にはロンドが当たらず、上昇も起きない。最も分かりやすい止め方で、いかく版なら止まらない。②ねこだましでドラフィアを怯ませる（おんみつマントで防げる）。③上がったニンフィアに、鋼・毒の打点やくろいきり・ほえるで対応する。④ものまねハーブ（とくせい「びんじょう」も同じ）で、上がった分をそのまま写す。⑤ワイドガードで全体技のハイパーボイスを防ぐか、おいかぜ・トリックルームで素早さの上昇を無駄にする。ロンドはすばやさだけでなくこうげき・とくこうもまとめて上げるため、ニンフィアの隣に置く理由として十分な強さがある。</p>';
  return h;
}
function expES() {
  const dn = C.stats('dragonite', 'adamant', {atk: 252, spe: 252});
  const tg = ['flutter_cs', 'calyrexs_cs', 'miraidon_cs', 'koraidon_as', 'chienpao_as', 'calyrexi_ha', 'whims_h', 'grimmsnarl_hb', 'urshifur_as', 'kyogre_cs', 'ogerpon_as', 'incin_hb', 'zacianc_as', 'kingambit_ha'];
  const es = (t, stab) => { return E.summarize(E.rolls({bp: 80, atk: dn.atk, atkMods: [6144], def: t.st.def, defStage: t.defStage || 0, stab, eff: E.eff('Normal', C.SP[t.sp].t), finalMods: t.final || []}), t.st.hp); };
  let h = `<div class="scroll"><table class="tbl"><thead><tr><th>相手</th><th class="num">ロンド<br><span class="muted">S-1 陽気ハチマキ（A${ST.S1.atk}）</span></th><th class="num">しんそく<br><span class="muted">カイリュー 意地ハチマキ（A${dn.atk}）・テラスノーマル</span></th><th class="num">しんそく<br><span class="muted">同・テラスなし</span></th></tr></thead><tbody>`;
  let win = 0, winT = 0;
  for (const k of tg) {
    const t = tgt(k), ro = atk(atkOpts('S1', {move: 'rondo', target: t})), a = es(t, 6144), b = es(t, 4096);
    if (ro.maxPct > a.maxPct) win++;
    if (ro.maxPct > b.maxPct) winT++;
    h += `<tr><th class="rowh" style="white-space:normal">${esc(t.label)}</th>${cell(ro)}${cell(a)}${cell(b)}</tr>`;
  }
  const u = tgt('urshifur_as'), rU = atk(atkOpts('S1', {move: 'rondo', target: u})), eU = es(u, 6144), nU = es(u, 4096);
  h += `</tbody></table></div><p class="cap" style="margin-top:8px"><b>表6-2</b>　どちらも優先度+2。同じ優先度の中は素早さ順なので、最速ドラフィア（${ST.S1.spe}）が最速カイリュー（${C.stats('dragonite', 'jolly', {spe: 252}).spe}）より先に動く。</p>`;
  h += `<p class="prose small" style="margin-top:10px">${tg.length}体のうち、ロンドがテラスノーマルのしんそくより多く削る相手は${win}体、テラスなしのしんそくより多く削る相手は${winT}体。等倍の相手（連撃ウーラオス）で比べると、テラスノーマルのしんそくはロンドの約${(eU.maxPct / rU.maxPct).toFixed(2)}倍、テラスなしのしんそくは約${(nU.maxPct / rU.maxPct).toFixed(2)}倍。<b>テラスを切らない限りロンドの方が強く、テラスノーマルと比べても、竜・妖・氷に抜群を取れてゴーストに無効化されないぶん、レギュIの上位相手にはロンドが勝る。</b></p>`;
  h += '<p class="prose small" style="margin-top:6px">差が出るのは耐久で、カイリューはH{{base dragonite hp}}・B{{base dragonite def}}・D{{base dragonite spd}}にマルチスケイル、ドラフィアはH{{base hp}}・B{{base def}}・D{{base spd}}。ドラフィアは先制で殴れる代わりに、上から1発もらうと落ちる（§2.5）。「しんそく並みの先制技を持つ、紙耐久のアタッカー」という見立ては計算上も成り立つ。</p>';
  return h;
}

/* ---------- §6.5 実験記録④ 味方撃ちのじゃくてんほけん ---------- */
function expWP() {
  // (A) ロンドで味方を撃つ：D-4（陽気A252）と補助型（D4S）
  const survCell = (r) => {
    const k = r.ko, lab = k.n >= 2 ? ['k1', '確実に耐える'] : k.p >= 0.9999 ? ['', '確定で落ちる'] : ['kr', `乱数で落ちる ${(k.p * 100).toFixed(1)}%`];
    return `<td class="num">${fmtPct(r.minPct)}–${fmtPct(r.maxPct)}%<span class="ko ${lab[0]}">${lab[1]}</span></td>`;
  };
  const pr = [['sylveon_hc'], ['sylveon_cs'], ['glaceon_hc'], ['glaceon_hc', true], ['glaceon_cs'], ['glaceon_cs', true]];
  let h = `<div class="scroll"><table class="tbl"><thead><tr><th>撃たれる味方（ひかえめ）</th><th class="num">D-4<br><span class="muted">${natJp('D4')} A252（A${ST.D4.atk}）</span></th><th class="num">補助型<br><span class="muted">${natJp('D4S')}・こうげきの個体値0（A${ST.D4S.atk}）</span></th></tr></thead><tbody>`;
  for (const [k, snow] of pr) {
    const t = tgt(k, snow ? {snow: true} : null);
    h += `<tr><th class="rowh" style="white-space:normal">${esc(t.label)}${snow ? '<br><span class="muted xs">ゆき（防御×1.5）</span>' : ''}</th>${['D4', 'D4S'].map(id => survCell(atk(atkOpts(id, {move: 'rondo', target: t})))).join('')}</tr>`;
  }
  h += '</tbody></table></div><p class="cap" style="margin-top:8px"><b>表6-4</b>　ロンドは妖・氷に抜群なので、耐えればじゃくてんほけんが発動する。</p>';
  h += '<p class="prose small" style="margin-top:10px">D-4のロンドは、すばやさに振ったニンフィアを{{dmg D4 rondo sylveon_cs ko}}で倒し、H252のニンフィアも{{dmg D4 rondo sylveon_hc ko}}。補助型ならH4のニンフィアにも{{dmg D4S rondo sylveon_cs pct}}、H4のグレイシアには{{dmg D4S rondo glaceon_cs pct}}で、どちらもすばやさに振ったまま耐える。グレイシアは防御が高く、ゆきの下ならD-4のままでもH4で{{dmg D4 rondo glaceon_cs snow pct}}に収まる。</p>';
  // (B) +4 の火力：ニンフィアのハイパーボイス・ドレインキッスと、グレイシアのふぶき
  const syl = C.stats('sylveon', 'modest', {hp: 4, spa: 252, spe: 252}), gla = C.stats('glaceon', 'modest', {hp: 4, spa: 252, spe: 252});
  const tg = ['miraidon_cs', 'miraidon_h', 'koraidon_as', 'rilla_ha', 'farigiraf_hb', 'incin_hd', 'calyrexi_ha', 'zamazenta_hb', 'zacianc_as', 'gholdengo_h'];
  const sp4 = (t, a, bp, type, o) => E.summarize(E.rolls(Object.assign({bp, atk: a, atkStage: 4, def: t.st.spd, defStage: 0, stab: 6144, eff: E.eff(type, C.SP[t.sp].t), finalMods: t.final || []}, o || {})), t.st.hp);
  const heal = (d, t) => Math.round(Math.min(d, t.st.hp) * 3 / 4);
  const ko = {hv: [], bz: [], rest: [], restN: new Set()}; let healMir = 0;
  h += `<div class="scroll" style="margin-top:16px"><table class="tbl"><thead><tr><th>相手</th><th class="num">ハイパーボイス（全体）<br><span class="muted">ニンフィア C+4</span></th><th class="num">ドレインキッス<br><span class="muted">ニンフィア C+4</span></th><th class="num">回復量<br><span class="muted">ドレインキッス</span></th><th class="num">ふぶき（全体）<br><span class="muted">グレイシア C+4</span></th></tr></thead><tbody>`;
  for (const k of tg) {
    const t = C.target(k);
    const hv = sp4(t, syl.spa, 90, 'Fairy', {bpMods: [4915], spread: true}), dk = sp4(t, syl.spa, 50, 'Fairy'), bz = sp4(t, gla.spa, 110, 'Ice', {spread: true});
    if (hv.ko.n === 1 && hv.ko.p >= 0.9999) ko.hv.push(C.SP[t.sp].jp); else { ko.rest.push(C.SP[t.sp].jp); ko.restN.add(hv.ko.text); }
    if (bz.ko.n === 1 && bz.ko.p >= 0.9999) ko.bz.push(C.SP[t.sp].jp);
    const h1 = heal(dk.min, t), h2 = heal(dk.max, t);
    if (k === 'miraidon_cs') healMir = h1;
    h += `<tr><th class="rowh" style="white-space:normal">${esc(t.label)}</th>${cell(hv)}${cell(dk)}<td class="num">${h1 === h2 ? h1 : h1 + '〜' + h2}</td>${cell(bz)}</tr>`;
  }
  const uniq = (a) => [...new Set(a)];
  const sylHp = syl.hp, fd = sp4(C.target('kyogre_h'), gla.spa, 70, 'Ice', {eff: 2});
  h += `</tbody></table></div><p class="cap" style="margin-top:8px"><b>表6-5</b>　+4はロンドの+2とじゃくてんほけんの+2。ニンフィア・グレイシアとも ひかえめ C252（とくこう${syl.spa}・${gla.spa}）。全体技はダブルの補正込み。回復量は与えたダメージ（相手のHPまで）の3/4。</p>`;
  h += `<p class="prose small" style="margin-top:10px">+4のハイパーボイスは、表の${tg.length}体のうち${uniq(ko.hv).join('・')}を確定1発にし、残る${uniq(ko.rest).join('・')}も${ko.restN.size === 1 ? [...ko.restN][0] : '2発以上'}。ドレインキッスは単体技なのでワイドガードに止められず、補助型のロンドで削れたニンフィア（H4、HP${sylHp}）も、ミライドン（H4）を倒せば${healMir}回復し、HPの${Math.round(healMir / sylHp * 100)}%を取り戻す。+2のすばやさで相手より先に動けば、回復は相手の攻撃より先に入る。</p>`;
  const sameKO = uniq(ko.bz).join('・') === uniq(ko.hv).join('・');
  h += `<p class="prose small" style="margin-top:6px">グレイシアの+4のふぶきが確定1発にする相手は${sameKO ? 'ハイパーボイスと同じ' : uniq(ko.bz).join('・')}。ニンフィアにない打点はフリーズドライ（水に抜群）で、H252のカイオーガにも${Math.floor(fd.minPct)}〜${Math.ceil(fd.maxPct)}%（${fd.ko.text}）。</p>`;
  h += '<p class="prose small" style="margin-top:6px">代わりに、味方撃ちのターンはドラフィアが相手を削らず、撃たれた味方はHPが減ったまま同じターンの攻撃を受ける。ねこだましで怯むとロンドもほけんも空振りになり、味方がまもるで防ぐと攻撃が成功しないので、上昇もほけんも起きない。相手のものまねハーブには、ほけんの分も含めたA・C+4・S+2をまとめて写される（§3.8）。</p>';
  return h;
}

/* ---------- forecast ---------- */
function rankAxis() {
  const pos = (r) => (r - 1) / 59 * 100, f = (x) => x.toFixed(2);
  let h = '<div class="rkscale"><span></span><div class="t">' + [1, 10, 20, 30, 40, 50, 60].map(r =>
    `<span style="left:${f(pos(r))}%${r === 1 ? ';transform:none' : r === 60 ? ';transform:translateX(-100%)' : ''}">${r}位</span>`).join('') + '</div></div>';
  for (const [k, lab] of [['S', 'シングル'], ['D', 'ダブル']]) {
    h += `<div class="rk"><span class="lab">${lab}</span><div class="ax">`;
    for (const [cls, name] of [['early', '初月'], ['settled', '定着後']]) {
      const [a, b] = CFG.rank[k][cls], l = pos(a), r = pos(b);
      // 帯の右に名前を置く。右端に近い帯は左に置く（スマホ幅で帯が細くても読めるように）
      const at = r > 65 ? `right:calc(${f(100 - l)}% + 4px)` : `left:calc(${f(r)}% + 4px)`;
      h += `<div class="band ${cls}" style="left:${f(l)}%;width:${f(r - l)}%" title="${name} ${a}〜${b}位"></div><span class="bl ${cls}" style="${at}">${name} ${a}〜${b}</span>`;
    }
    h += '</div></div>';
  }
  return h;
}
function adopt(groups, dbl) {
  let h = '<div class="stack" style="gap:16px">';
  for (const [title, items] of groups) {
    // 降順に並んでいるか（「その他」は末尾に置ける）
    const vals = items.filter(([n]) => n !== 'その他').map(([, p]) => p);
    if (vals.some((v, i) => i > 0 && v > vals[i - 1])) throw new Error(`採用率「${title}」が降順になっていない（report.config.js）`);
    h += `<div><div class="cap" style="margin-bottom:6px"><b>${title}</b></div><div class="adopt">`;
    for (const [n, p] of items) h += `<div class="ad${dbl ? ' d' : ''}"><span class="nm">${n}</span><span class="tr"><span class="fl" style="width:${p}%"></span></span><span class="pc">${p}%</span></div>`;
    h += '</div></div>';
  }
  return h + '</div>';
}

/* ---------- 判定の写しの照合 ----------
   実験③（tbl-exp5）の S-1 の列（印 c1）は、§2.1（tbl-s-match）の判定の写し。名前で引いて食い違えば止める。 */
function checkSameVerdicts(html, srcId, dstId, mark) {
  const rows = (id) => {
    const i = html.indexOf(`id="${id}"`); if (i < 0) throw new Error('表 ' + id + ' がない');
    const seg = html.slice(i, html.indexOf('</table>', i));
    return [...seg.matchAll(/<tr>.*?<th class="rowh">(.*?)<\/th>(.*?)<\/tr>/gs)].map(m => [m[1].replace(/<[^>]+>/g, '').trim(), m[2]]);
  };
  const src = new Map(rows(srcId).map(([n, r]) => [n, (r.match(/class="v [^"]*">(.*?)</) || [])[1]]));
  for (const [n, r] of rows(dstId)) {
    const v = (r.match(new RegExp(`class="v [^"]* ${mark}">(.*?)<`)) || [])[1];
    if (!src.has(n)) throw new Error(`${dstId} の ${n} が ${srcId} にない`);
    if (v !== src.get(n)) throw new Error(`${dstId} の ${n}：${v} と ${srcId} の ${src.get(n)} が食い違う`);
  }
}

/* ---------- assemble ---------- */
let head = fs.readFileSync(P('templates/head.html'), 'utf8');
const chipCss = E.TYPES.concat(['Stellar']).map(t => `.t-${t}{background:var(--t-${t})}`).join('') +
  '.calclist{list-style:none;margin:0;padding:0;display:grid;gap:4px;font-size:13px}.calclist li{display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 12px;padding:4px 0;border-bottom:1px dashed var(--rule2)}.calclist li:last-child{border-bottom:none}.calclist .mono{color:var(--ink2)}';
head = head.replace('</style>', chipCss + '\n</style>');
let body = fs.readFileSync(P('templates/body.html'), 'utf8');
const parts = {
  SPRITE: sprite(), ILLUST: illust(), ARCHIVE: archive(), TYPECHIPS: typeChips(), DEFCHART: defChart(), SKINTABLE: skinTable(),
  RADAR: radar(), RADARTABLE: radarTable(), STATBARS: statBars(), SINGLES_ATK: singlesAtk(), SINGLES_DEF: singlesDef(), CHEER: cheer(),
  EEVEES: eevees(), SPEEDTBL: speedTable(), TERA: teraMatrix(), TRAINING: training(), EXP_LR: expLR(), EXP_FACADE: expFacade(), EXP_SYL: expSyl(), EXP_ES: expES(), EXP_WP: expWP(),
  RANKAXIS: rankAxis(), ADOPT_S: adopt(CFG.adoptS, false), ADOPT_D: adopt(CFG.adoptD, true),
};
for (const k in parts) {
  const tag = `<!--@${k}-->`;
  if (!body.includes(tag)) throw new Error('missing placeholder ' + k);
  body = body.split(tag).join(parts[k]);
}
const left = body.match(/<!--@[A-Z_]+-->/g);
if (left) throw new Error('unfilled ' + left.join(','));
const res = T.resolve(body);
checkSameVerdicts(res.html, 'tbl-s-match', 'tbl-exp5', 'c1');
const script = ['engine.js', 'data.js', 'core.js', 'sets.js', 'ui.js'].map(f => `/* ${f} */\n` + fs.readFileSync(P('src', f), 'utf8')).join('\n');
const html = head + '\n' + res.html + '\n<script>\n' + script + '\n</script>\n';
fs.mkdirSync(P('dist'), {recursive: true});
fs.writeFileSync(P('dist/draffia.html'), html);
fs.mkdirSync(P('notes'), {recursive: true});
fs.writeFileSync(P('notes/claims.md'), T.claimsMarkdown(res.claims));
console.log('written dist/draffia.html', (html.length / 1024).toFixed(1) + 'KB', '/ claims', res.claims.length);
