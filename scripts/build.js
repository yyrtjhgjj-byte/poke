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
function tgt(key, extra) { const t = C.target(key); return Object.assign({sp: t.sp, st: t.st, types: t.types, final: t.final, defStage: t.defStage || 0, label: t.label}, extra || {}); }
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
      ['koraidon_as'], ['koraidon_as', {tera: 'Fire'}, 'テラス炎'], ['calyrexs_cs', {tera: 'Fairy'}, 'テラスフェアリー'], ['grimmsnarl_hd'], ['grimmsnarl_hb'], ['mimikyu_as'], ['zacianc_as'], ['calyrexi_ha']]],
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
  const s1 = ST.S1, bulk = ['hp', 'def', 'spd'];
  let h = `<div class="scroll"><table class="tbl"><thead><tr><th>相手の攻撃</th><th class="num">S-1 ${natJp('S1')} ${evStr('S1', bulk)}<br><span class="muted">${s1.hp}-${s1.def}-${s1.spd}</span></th></tr></thead><tbody>`;
  for (const k of rows) {
    const p = C.attack(k);
    const a = C.vsDrf(p, {st: s1});
    h += `<tr><th class="rowh" style="white-space:normal">${esc(p.label)}</th>${cell(a)}</tr>`;
  }
  return h + '</tbody></table></div><p class="cap" style="margin-top:8px"><b>表2-4</b>　緑は確定で落ちる、黄は乱数で落ちる。それ以外は1発耐え。S-2・S-3・S-5も同じ配分（S-3はテラスタルの前）。</p>';
}

/* ---------- dragon cheer ---------- */
function cheer() {
  const mir = C.stats('miraidon', 'modest', {hp: 4, spa: 252, spe: 252});
  const kor = C.stats('koraidon', 'adamant', {hp: 4, atk: 252, spe: 252});
  const pc = (r, hp) => { const s = E.summarize(r, hp); return `<td class="num">${fmtPct(s.minPct)}–${fmtPct(s.maxPct)}%<span class="ko ${koClass(s.ko)}">${shortKO(s.ko)}</span></td>`; };
  const tg = ['incin_hdav', 'calyrexs_cs', 'rilla_av', 'amoong_hb', 'calyrexi_ha', 'ironhands_av', 'farigiraf_hb', 'kingambit_ha', 'zamazenta_hb'];
  let h = '<div class="scroll"><table class="tbl"><thead><tr><th>ミライドン りゅうせいぐん →</th><th class="num">メガネ<br><span class="muted">1発目</span></th><th class="num">メガネ<br><span class="muted">2発目（C-2）</span></th><th class="num">レンズ＋エール<br><span class="muted">1発目（急所）</span></th><th class="num">レンズ＋エール<br><span class="muted">2発目（急所）</span></th></tr></thead><tbody>';
  for (const k of tg) {
    const t = C.target(k), ef = E.eff('Dragon', C.SP[t.sp].t);
    const base = {bp: 130, atk: mir.spa, def: t.st.spd, defMods: t.av ? [6144] : [], stab: 6144, eff: ef, defStage: 0};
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
  h += '<p class="prose small" style="margin-top:12px">1発目はメガネとほぼ同じ火力で、2発目以降はメガネ型の約2倍になる。拘りがないため、まもるとイナズマドライブを打ち分けられる。タケルライコのりゅうせいぐんも同じ理屈で毎ターン急所になり、急所判定の高い技を持つオリジンパルキア（あくうせつだん）はエールだけで確定急所になる。</p><p class="prose small" style="margin-top:6px">ただしエールは優先度0で、ドラフィア（陽気でS{{stat D3 spe}}）は最速のミライドン（{{spe miraidon timid 252}}）より遅い。1ターン目のミライドンの攻撃には間に合わないため、急所の1発目は2ターン目になる（§3.4 D-3）。</p>';
  return h;
}

/* ---------- §3.5 輪舞の相棒比較（イーブイ系。定義と計算は scripts/eevees.js、A4資料と共通） ---------- */
const EEV = require('./eevees.js');
const EEV_BASE = EEV.BASE, STORED = EEV.STORED, UP = EEV.UP, UP_N = EEV.UP_N, WP_UP = EEV.WP_UP;
function eevees() {
  const spe = {}, rows = EEV.rows();
  let h = `<div class="scroll"><table class="tbl" id="tbl-eevees"><thead><tr><th>ポケモン</th><th class="num">素早さ<br><span class="muted">±0 → +${UP}</span></th><th>+${UP}の主力技</th><th>相手</th><th class="num">ダメージ</th></tr></thead><tbody>`;
  for (const r of rows) {
    const n = r.hits.length;
    spe[r.sp] = [r.spe0, r.speUp];
    r.hits.forEach((x, i) => {
      const rs = n > 1 ? ` rowspan="${n}"` : '';
      h += '<tr>' + (i === 0 ? `<th class="rowh"${rs} style="white-space:normal">${r.jp} <span class="chip t-${r.t}">${JP[r.t]}</span><br><span class="muted xs">${r.ab}・${r.natJp} ${r.evs}</span></th><td class="num"${rs}>${r.spe0} → ${r.speUp}</td><td${rs}>${r.mv}</td>` : '') +
        `<td style="white-space:normal">${esc(x.label)}</td>${cell(x.res)}</tr>`;
    });
  }
  h += `</tbody></table></div><p class="cap" style="margin-top:8px"><b>表3-2</b>　ステップエール1回（全能力+${UP}）の後。持ち物なし。全体技はダブルの補正（×0.75）込み。アシストパワーは上昇1段階ごとに威力+20で、全能力+${UP}の${UP_N}段階で${STORED(UP_N)}、上昇2回の${UP_N * 2}段階で${STORED(UP_N * 2)}。</p>`;
  const s = (sp) => spe[sp][1];
  const s2 = (sp) => E.boost(spe[sp][0], UP * 2);
  // 表の相手への確定数（「確定1発」「乱数1発 93.8%」の形）
  const ko = (sp, k) => rows.find(x => x.sp === sp).hits.find(x => x.key === k).res.ko.text.replace(/\((.*)\)/, ' $1');
  h += '<ul class="points small" style="margin-top:12px">' +
    `<li><b>ニンフィア</b>　本命の相方（§3.4 D-1）。+${UP}のすばやさは${s('sylveon')}で、最速の黒バドレックス（{{spe calyrexs timid 252}}）を抜くには上昇2回（${s2('sylveon')}）が要る。それでも、フェアリースキンのハイパーボイス（全体）は+${UP}でミライドンを${ko('sylveon', 'miraidon_cs')}にし、竜・悪・格闘の禁止級にまとめて抜群を取る。ぼうぎょ・とくぼうも上がり、ミライドンのイナズマドライブを{{hit D1 mir_drift_specs syl dst=1 pct}}で耐える（上昇前は{{hit D1 mir_drift_specs syl ko}}）。単体技のドレインキッスで回復もできる。確定数は§6.2 実験記録①、じゃくてんほけんとの組み合わせは§6.5 実験記録④。</li>` +
    `<li><b>エーフィ</b>　+${UP}で${s('espeon')}と、1回の上昇で最速の黒バドレックスを抜く3体の1つ。アシストパワーは上昇1回で威力${STORED(UP_N)}、2回で${STORED(UP_N * 2)}になる。単体技で、+${UP}ではミライドン（H4 CS）に${ko('espeon', 'miraidon_cs')}だが、モロバレル（HB特化）は${ko('espeon', 'amoong_hb')}。特性マジックミラーで、ちょうはつ・アンコール・キノコのほうしを跳ね返す（隣のドラフィアに向いたちょうはつは跳ね返せない）。悪タイプ（ガオガエン・パオジアン・ドドゲザン）にはエスパー技が当たらない。</li>` +
    `<li><b>グレイシア</b>　全体技を持つブイズの中で最も火力が高い。+${UP}のふぶきは、ミライドンを${ko('glaceon', 'miraidon_cs')}、とつげきチョッキのゴリランダー（H252）を${ko('glaceon', 'rilla_av')}にする。竜・草・地面・飛行に抜群で、ミライドン・コライドン・ランドロスにまとめて通る。ゆきの外では命中70%で、鋼・炎・水には半減される。ロンドで撃つとじゃくてんほけんが発動する（§6.5 実験記録④）。</li>` +
    `<li><b>ブースター</b>　物理の相方。+${UP}のフレアドライブでも、ロンドが半減される鋼（ザシアン(王)・サーフゴー）を確定1発にし、ドラフィアと攻撃範囲が重ならない。特性もらいびで炎技を吸収する。反動があり、防御は${EEV_BASE.flareon[2]}と低いが、ぼうぎょ+${UP}で少し補える。</li>` +
    `<li><b>シャワーズ</b>　火力は控えめで、だくりゅう（全体）は、とつげきチョッキのガオガエン（HD特化）に${ko('vaporeon', 'incin_hdav')}止まり。HP${EEV_BASE.vaporeon[0]}にぼうぎょ・とくぼう+${UP}が乗る耐久と、特性ちょすいでカイオーガのしおふきを吸収できる点で場に残る。</li>` +
    `<li><b>ブラッキー</b>　攻撃役ではなく、上昇を運ぶ役。特性せいしんりょくでいかくとねこだましの怯みを受けず、バークアウトで相手のとくこうを下げ、バトンタッチで全能力+${UP}を控えに渡す。もとの耐久にぼうぎょ・とくぼう+${UP}が乗り、場に居座りやすい。すばやさは+${UP}でも${s('umbreon')}と遅い。タイプ不一致のアシストパワーは、+${UP}ではモロバレル（HB特化）に${ko('umbreon', 'amoong_hb')}で、上昇2回（威力${STORED(UP_N * 2)}）なら確定1発になる。表は火力をそろえて比べるためC252にしたが、実戦では耐久に振る。</li>` +
    `<li><b>サンダース・リーフィア・イーブイ</b>　ニンフィアは1回の上昇では最速の黒バドレックスに届かないので、1回で上を取りたい構築では、エーフィと、+${UP}で${s('jolteon')}のサンダース、ようきで${s('leafeon')}のリーフィアが候補になる。ただし、サンダースのでんき技は竜に半減され、カイオーガ（H4 CS）にも+${UP}では${ko('jolteon', 'kyogre_cs')}。リーフィアのリーフブレードは連撃ウーラオスを${ko('leafeon', 'urshifur_as')}にするが、くさ技も竜・鋼・炎・飛行に半減される。イーブイはてきおうりょくのとっておきが強いが、ほかの技をすべて使うまで撃てず、+${UP}ではミライドンに${ko('eevee', 'miraidon_cs')}。</li></ul>` +
    '<p class="prose small" style="margin-top:8px">相方の本命はニンフィアのまま。1回の上昇では速さが届かないが、全体技で竜・悪・格闘の禁止級にまとめて抜群を取れる相方はほかにいない。1回の上昇で禁止級より速くしたい構築ではエーフィ・サンダース、鋼が重い構築ではブースター、ちょうはつ・キノコのほうしが重い構築ではエーフィ、いかく・ねこだましが重い構築ではブラッキー、ゆきの構築や水への打点がほしい構築ではグレイシアが候補になる。</p>';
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
  return h + '</tbody></table></div><p class="cap" style="margin-top:8px"><b>表4-1</b>　相手は使用率上位の一般的な最速・準速（トリル型は最遅）に、ニンフィア（無補正S252）を加えたもの。スカーフ等の補正は含まない。上限の目安なので、実戦の相手はこれより遅いことが多い（ダブルのタケルライコはひかえめが9割を超え、S252でも{{spe ragingbolt modest 252}}）。</p>';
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
    '<p>攻撃と素早さに全振り。S{{stat S1 spe}}は、最速の{{spvs S1 urshifur/jolly chiyu/timid landoi/timid ogerpon/jolly tornadus/timid}}。</p><p>意地にすると、H252のコライドンへのロンドは{{dmg S1 rondo koraidon_h ko}}から{{dmg S1A rondo koraidon_h ko}}に、H252のミライドンへは{{dmg S1 rondo miraidon_h ko}}から{{dmg S1A rondo miraidon_h ko}}になる。代わりにS{{stat S1A spe}}となり、最速の{{spvs S1A urshifur/jolly lunala/timid}}。上位のウーラオスに先手を取れる陽気を基本とした。</p>',
    [['与ダメージ（陽気ハチマキ）', [
      L('S1', 'rondo', 'flutter_cs'), L('S1', 'rondo', 'flutter_cs', {tera: 'Normal'}, null, 'テラスノーマル'), L('S1', 'rondo', 'chienpao_as'),
      L('S1', 'rondo', 'miraidon_cs'), L('S1', 'rondo', 'koraidon_as'), L('S1', 'doubleedge', 'urshifur_as'),
      L('S1', 'doubleedge', 'kyogre_cs'), L('S1', 'doubleedge', 'calyrexs_cs'), L('S1', 'crunch', 'calyrexs_cs'), L('S1', 'doubleedge', 'hooh_hb')]],
     ['意地ハチマキにした場合', [L('S1A', 'rondo', 'koraidon_h'), L('S1A', 'rondo', 'miraidon_h'), L('S1A', 'doubleedge', 'tinglu_hb')]],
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
  h += trainCard('4.4', 'S-5', '竜皮タスキ', 'S5', [['持ち物', 'きあいのタスキ']],
    '<p>配分はS-1と同じ陽気AS。タスキは満タンのときだけ働くので、先発に置き、相手の1発を耐えてから優先度+2のロンドで返す。</p><p>すてみタックルは入れない。こちらが先に動いてすてみの反動を受けると、HPが減ってタスキが働かなくなるためである。代わりに反動のないのしかかり（威力{{bp bodyslam skin}}）を使う。</p><p>連続技とステルスロックには弱い。コライドンのスケイルショットは{{hit S5 kor_scale ko}}で、タスキの上から倒される。</p>',
    [['与ダメージ（陽気・持ち物補正なし）', [
      L('S5', 'rondo', 'flutter_cs'), L('S5', 'rondo', 'chienpao_as'), L('S5', 'rondo', 'mimikyu_as'), L('S5', 'rondo', 'dragonite_h'), L('S5', 'rondo', 'dragonite_h', {final: null}, null, '2発目（マルチスケイルなし）'),
      L('S5', 'rondo', 'koraidon_as'), L('S5', 'rondo', 'miraidon_cs'), L('S5', 'crunch', 'calyrexs_cs'), L('S5', 'bodyslam', 'miraidon_cs'), L('S5', 'bodyslam', 'koraidon_as'), L('S5', 'bodyslam', 'kyogre_cs')]],
     [`被ダメージ（${evStr('S5', ['hp', 'def', 'spd'])}・タスキで耐えて返す相手）`, [D('S5', 'pao_icicle_none'), D('S5', 'cs_barrage'), D('S5', 'dnite_outrage'), D('S5', 'mimi_pr')]],
     ['タスキの上から倒される技', [D('S5', 'kor_scale')]]]);
  h += trainCard('4.5', 'D-1', '輪舞ブイズ', 'D1', [['特性', 'ステップエール'], ['持ち物', 'おんみつマント']],
    '<p>陽気AS。S{{stat D1 spe}}は、隣に置くイーブイ系のうちエーフィ（同速）とサンダースを除く7体より速い。ロンドでも、りゅうのまいでも、同じターンの味方の技から上昇が乗る。このゆびとまれ・いかりのこな（優先度+2）を使う相手のうち、ドラフィアより遅いものには、ロンドを先に撃てる。</p><p>持ち物はおんみつマント。ねこだましで怯むと、ロンドもりゅうのまいも止まり、上昇が起きない。こうげきに振るのは、ロンドで妖・氷を削るためである。</p>',
    [['与ダメージ（陽気・補正なし）', [L('D1', 'rondo', 'flutter_cs'), L('D1', 'rondo', 'chienpao_as'), L('D1', 'rondo', 'whims_h'), L('D1', 'rondo', 'grimmsnarl_hd'), L('D1', 'rondo', 'miraidon_cs'), L('D1', 'rondo', 'calyrexi_ha')]]]);
  h += trainCard('4.6', 'D-2', '味方撃ち補助', 'D2', [['特性', 'ステップエール'], ['持ち物', 'おんみつマント ／ オボンのみ']],
    '<p>こうげきの個体値を0にし、性格もこうげきの下がるおだやかにして、味方を撃つロンドのダメージを抑える（A{{stat D2 atk}}）。じゃくてんほけんを持ったニンフィアかグレイシアを撃てば、ほけんと合わせてA・C+3、B・D・S+1になる。陽気ASのロンドは、ニンフィア（H252 C252）に{{dmg D1 rondo sylveon_hc pct}}で、味方撃ちには向かない。</p><p>HPと特防に振り、特殊の全体技を受ける。S{{stat D2 spe}}（無振り）でも、ニンフィア・グレイシアより速い。速い誘導より先に撃つなら、おくびょうでS{{spe draffia timid 252}}にする。味方の配分ごとの計算と、C+3の火力は§6.5 実験記録④。</p>',
    [['味方へのロンド（じゃくてんほけん）', [L('D2', 'rondo', 'sylveon_hc'), L('D2', 'rondo', 'sylveon_cs'), L('D1', 'rondo', 'sylveon_hc', null, null, '陽気AS（D-1）の場合'),
      L('D2', 'rondo', 'glaceon_hc'), L('D2', 'rondo', 'glaceon_hc', {snow: true}, null, 'ゆき')]],
     [`被ダメージ（${evStr('D2', ['hp', 'def', 'spd'])}）`, [D('D2', 'fm_moon_timid'), D('D2', 'mir_gleam_specs_d'), D('D2', 'cs_barrage_specs_d'), D('D2', 'kyo_spout_d'), D('D2', 'ci_lance_d'), D('D2', 'pao_icicle_none')]]]);
  const hh = (mv, k) => L('D3', mv, k, null, {hh: true}, 'てだすけ');
  h += trainCard('4.7', 'D-3', '竜皮アタッカー', 'D3', [['特性', 'ドラゴンスキン'], ['持ち物', 'クリアチャーム ／ いのちのたま ／ きあいのタスキ']],
    '<p>クリアチャームは火力が上がらない代わりに、ガオガエンとランドロスのいかくを無効化する。いかく1回で火力は2/3になるため、ダブルでは珠より安定する。</p><p>てだすけを受けたロンドは、{{kolist D3 rondo miraidon_cs whims_h koraidon_as hh}}。技の1枠をドラゴンエールにすると、ピントレンズの竜の味方を確定急所にできる（§3.6）。エールを入れるなら、優先度0のエールを撃つ前に上から落とされないよう、きあいのタスキを持たせる（§5.2 T-D4）。</p>',
    [['与ダメージ（陽気・補正なし）', [L('D3', 'rondo', 'flutter_cs'), L('D3', 'rondo', 'chienpao_as'), L('D3', 'rondo', 'whims_h'), L('D3', 'rondo', 'grimmsnarl_hd'), L('D3', 'doubleedge', 'incin_hb'), L('D3', 'doubleedge', 'incin_hb', null, {atkStage: -1}, 'いかく後'),
      L('D3', 'doubleedge', 'rilla_ha'), L('D3', 'doubleedge', 'urshifur_as'), L('D3', 'doubleedge', 'tornadus_h'), L('D3', 'doubleedge', 'amoong_hb'), L('D3', 'crunch', 'calyrexs_cs'), L('D3', 'crunch', 'lunala_hb')]],
     ['てだすけ込み', [hh('rondo', 'miraidon_cs'), hh('rondo', 'koraidon_as'), hh('rondo', 'whims_h'), hh('rondo', 'bolt_h'), hh('rondo', 'calyrexi_ha')]]]);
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
  return h + '</tbody></table></div><p class="cap" style="margin-top:8px"><b>表6-7</b>　ようき A252・持ち物なし。からげんきは状態異常時の威力で計算。</p><p class="prose small" style="margin-top:10px">からげんきはやけどでも威力が落ちず、スキンで{{bp facadest skin}}になる。すてみより約17%強く反動もない。眠り・まひにならないため、ダブルのキノコのほうし（モロバレル・ドーブル）とあくびを無視できる。だまが働くのは1ターン目の終わりからなので、1ターン目はからげんきの威力が{{bp facade skin}}にとどまり、ほうしも防げない。</p><p class="prose small" style="margin-top:6px">ただしかえんだまはロンドの威力も半減させ、ハバタクカミへのロンドは{{dmg AS rondo flutter_cs burn full}}まで落ちる。どくどくだまならロンドは落ちないが、毒のダメージが1/16、2/16、3/16と増えていく。ロンドを主力にするなら毒、すてみの代わりとして使い切るなら火傷が向く。</p>';
}
function expSyl() {
  const syl = C.stats('sylveon', 'modest', {hp: 4, spa: 252, spe: 252});
  const s0 = C.stats('sylveon', 'modest', {hp: 252, spa: 252}).spe, s1 = syl.spe, s2 = C.stats('sylveon', 'timid', {hp: 4, spa: 252, spe: 252}).spe;
  const U1 = UP, U2 = UP * 2;
  let h = `<div class="cols"><div class="scroll"><table class="tbl compact"><thead><tr><th>ニンフィアの配分</th><th class="num">素早さ</th><th class="num">上昇1回（+${U1}）<br>→ 2回（+${U2}）</th><th>抜ける相手<br><span class="muted">1回／2回</span></th></tr></thead><tbody>`;
  const beat = (s) => { const b = SPEED_LIST.filter(([, v]) => v < s); return b.length === SPEED_LIST.length ? `一覧のすべて` : b.length ? `${b[0][0]}（${b[0][1]}）まで` : '—'; };
  for (const [lab, v] of [['無振り', s0], ['無補正S252', s1], ['おくびょうS252', s2]]) h += `<tr><td>${lab}</td><td class="num">${v}</td><td class="num">${E.boost(v, U1)} → ${E.boost(v, U2)}</td><td>${beat(E.boost(v, U1))}／${beat(E.boost(v, U2))}</td></tr>`;
  h += '</tbody></table></div>';
  h += '<div class="panel stack" style="gap:8px"><h4 style="margin:0">ステップエールがブイズに渡す能力上昇</h4><ul class="points small">' +
    '<li><b>ロンド</b>：攻撃が成功するたびに、隣のイーブイ系の全能力+' + UP + '（A・B・C・D・S+' + UP + '）。優先度+' + C.DM.rondo.pri + 'で先に動くため、同じターンの味方の技から乗り、ぼうぎょ・とくぼうの上昇も相手の攻撃より先に入る。トリックルームの下でも先に動く。</li>' +
    '<li><b>りゅうのまい</b>：自分を対象にする踊り技なので、相手のまもる・サイコフィールド・テイルアーマー・誘導に止められない。優先度0で、隣のイーブイ系より先に動けば同じターンから乗る（陽気のS' + ST.D1.spe + 'は、エーフィ・サンダース以外より速い）。ちょうはつには止められる。</li>' +
    '<li><b>シングル</b>：隣がいないため、上昇は起きない。</li>' +
    '<li><b>バトンタッチ</b>：イーブイ系はバトンタッチを覚えるので、受け取った上昇を控えに引き継げる。</li></ul></div></div>';
  const tg = ['koraidon_as', 'urshifur_as', 'chienpao_as', 'miraidon_cs', 'ironhands_av', 'ogerpon_as', 'ogerpon_hf', 'rilla_av', 'tornadus_h', 'calyrexs_cs', 'farigiraf_hb', 'incin_hdav', 'calyrexi_ha', 'kingambit_ha', 'zamazenta_hb', 'zacianc_as', 'gholdengo_h'];
  const cols = [['±0', 0, '上昇なし'], ['+' + U1, U1, '上昇1回'], ['+' + U2, U2, '上昇2回']];
  const ko1 = {}, rand2 = []; cols.forEach(([, st]) => { ko1[st] = []; });
  const nm = (t) => t.short || C.SP[t.sp].jp;
  h += `<div class="scroll" style="margin-top:16px"><table class="tbl"><thead><tr><th>ハイパーボイス（全体）→<br><span class="muted">ニンフィア 控えめC252・持ち物なし</span></th>${cols.map(([l, , n]) => `<th class="num">C${l}<br><span class="muted">${n}</span></th>`).join('')}</tr></thead><tbody>`;
  for (const k of tg) {
    const t = C.target(k), ef = E.eff('Fairy', t.types || C.SP[t.sp].t);
    h += `<tr><th class="rowh" style="white-space:normal">${esc(t.label)}</th>`;
    for (const [, st] of cols) {
      const s = E.summarize(E.rolls({bp: 90, bpMods: [4915], atk: syl.spa, atkStage: st, def: t.st.spd, defStage: 0, defMods: t.av ? [6144] : [], stab: 6144, eff: ef, spread: true, finalMods: t.final || []}), t.st.hp);
      if (s.ko && s.ko.n === 1 && s.ko.p >= 0.9999) ko1[st].push(nm(t)); else if (st === U2 && s.ko && s.ko.n === 1) rand2.push(`${nm(t)}（${(s.ko.p * 100).toFixed(1)}%）`);
      h += `<td class="num">${fmtPct(s.minPct)}–${fmtPct(s.maxPct)}%<span class="ko ${koClass(s.ko)}">${shortKO(s.ko)}</span></td>`;
    }
    h += '</tr>';
  }
  const newly = ko1[U1].filter(n => !ko1[0].includes(n)), newly2 = ko1[U2].filter(n => !ko1[U1].includes(n));
  h += '</tbody></table></div><p class="cap" style="margin-top:8px"><b>表6-1</b>　フェアリースキン（威力×1.2）・タイプ一致・ダブルの全体技補正（×0.75）込み。「抜ける相手」は使用率上位の一般的な最速・準速のうち、上昇後の素早さより遅い最も速い相手。</p>';
  h += `<p class="prose small" style="margin-top:10px">上昇1回（+${U1}）で、確定1発の相手に${newly.join('・')}が加わる。ただし+${U1}のすばやさ（無補正S252で${E.boost(s1, U1)}）は${beat(E.boost(s1, U1))}で、禁止級の最速には届かない。上昇2回（+${U2}）では、すばやさ${E.boost(s1, U2)}で一覧のすべてを抜き、${newly2.length ? newly2.join('・') + 'も確定1発になる' : '新たな確定1発はないが'}${rand2.length ? `、${rand2.join('・')}が乱数1発に入る` : ''}。残りは2発以上かかり、なかでも鋼（ザマゼンタ・ザシアン・サーフゴー）は、ドラフィアのロンドも半減で通りにくい。</p>`;
  h += '<p class="prose small" style="margin-top:6px">止め方は5つある。①サイコフィールド（イエッサン♀）・テイルアーマー（リキキリン）・まもるで、相手に向けたロンドを防ぐ。ただし、りゅうのまいと、味方のイーブイ系を撃つロンド（§6.5）は止まらない。②ねこだましでドラフィアを怯ませる（おんみつマントで防げる）。ちょうはつは、りゅうのまいだけを止める。③上がったニンフィアに、鋼・毒の打点やくろいきり・ほえるで対応する。④ものまねハーブ（とくせい「びんじょう」も同じ）で、上がった分をそのまま写す。⑤ワイドガードで全体技のハイパーボイスを防ぐか、おいかぜ・トリックルームで素早さの上昇を無駄にする。1回の上昇は小さいが、ステップエールはぼうぎょ・とくぼうを含むすべての能力をまとめて上げるので、上がったニンフィアは場に残りやすく、ロンドのたびに伸びていく。</p>';
  return h;
}
function expES() {
  const dn = C.stats('dragonite', 'adamant', {atk: 252, spe: 252});
  const tg = ['flutter_cs', 'calyrexs_cs', 'miraidon_cs', 'koraidon_as', 'chienpao_as', 'calyrexi_ha', 'whims_h', 'grimmsnarl_hd', 'urshifur_as', 'kyogre_cs', 'ogerpon_as', 'incin_hb', 'zacianc_as', 'kingambit_ha'];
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
  // (A) ロンドで味方を撃つ：D-1（陽気A252）と D-2（味方撃ち補助）
  const survCell = (r) => {
    const k = r.ko, lab = k.n >= 2 ? ['k1', '確実に耐える'] : k.p >= 0.9999 ? ['', '確定で落ちる'] : ['kr', `乱数で落ちる ${(k.p * 100).toFixed(1)}%`];
    return `<td class="num">${fmtPct(r.minPct)}–${fmtPct(r.maxPct)}%<span class="ko ${lab[0]}">${lab[1]}</span></td>`;
  };
  const pr = [['sylveon_hc'], ['sylveon_cs'], ['glaceon_hc'], ['glaceon_hc', true], ['glaceon_cs'], ['glaceon_cs', true]];
  let h = `<div class="scroll"><table class="tbl"><thead><tr><th>撃たれる味方（ひかえめ）</th><th class="num">D-1<br><span class="muted">${natJp('D1')} A252（A${ST.D1.atk}）</span></th><th class="num">D-2<br><span class="muted">${natJp('D2')}・こうげきの個体値0（A${ST.D2.atk}）</span></th></tr></thead><tbody>`;
  for (const [k, snow] of pr) {
    const t = tgt(k, snow ? {snow: true} : null);
    h += `<tr><th class="rowh" style="white-space:normal">${esc(t.label)}${snow ? '<br><span class="muted xs">ゆき（防御×1.5）</span>' : ''}</th>${['D1', 'D2'].map(id => survCell(atk(atkOpts(id, {move: 'rondo', target: t})))).join('')}</tr>`;
  }
  h += '</tbody></table></div><p class="cap" style="margin-top:8px"><b>表6-4</b>　ロンドは妖・氷に抜群なので、耐えればじゃくてんほけんが発動する。</p>';
  h += '<p class="prose small" style="margin-top:10px">D-1のロンドは、すばやさに振ったニンフィアを{{dmg D1 rondo sylveon_cs ko}}で倒し、H252のニンフィアも{{dmg D1 rondo sylveon_hc ko}}。D-2ならH4のニンフィアにも{{dmg D2 rondo sylveon_cs pct}}、H4のグレイシアには{{dmg D2 rondo glaceon_cs pct}}で、どちらもすばやさに振ったまま耐える。グレイシアは防御が高く、ゆきの下ならD-1のままでもH4で{{dmg D1 rondo glaceon_cs snow pct}}に収まる。</p>';
  // (B) 味方撃ち（C+WP_UP）の火力：ニンフィアのハイパーボイス・ドレインキッスと、グレイシアのふぶき（計算は scripts/eevees.js の wp）
  const P4 = EEV.wp(), rg = EEV.rg, syl = P4.syl, gla = P4.gla, W = WP_UP;
  h += `<div class="scroll" style="margin-top:16px"><table class="tbl"><thead><tr><th>相手</th><th class="num">ハイパーボイス（全体）<br><span class="muted">ニンフィア C+${W}</span></th><th class="num">ドレインキッス<br><span class="muted">ニンフィア C+${W}</span></th><th class="num">回復量<br><span class="muted">ドレインキッス</span></th><th class="num">ふぶき（全体）<br><span class="muted">グレイシア C+${W}</span></th></tr></thead><tbody>`;
  for (const {t, hv, dk, bz, h1, h2} of P4.rows) h += `<tr><th class="rowh" style="white-space:normal">${esc(t.label)}</th>${cell(hv)}${cell(dk)}<td class="num">${h1 === h2 ? h1 : h1 + '〜' + h2}</td>${cell(bz)}</tr>`;
  h += `</tbody></table></div><p class="cap" style="margin-top:8px"><b>表6-5</b>　C+${W}は、ステップエールの+${UP}とじゃくてんほけんの+2。こうげきも+${W}、ぼうぎょ・とくぼう・すばやさは+${UP}になる。ニンフィア・グレイシアとも ひかえめ C252（とくこう${syl.spa}・${gla.spa}）。全体技はダブルの補正込み。回復量は与えたダメージ（相手のHPまで）の3/4。</p>`;
  h += `<p class="prose small" style="margin-top:10px">+${W}のハイパーボイスは、表の${P4.rows.length}体のうち${P4.koHv.join('・')}を確定1発にする。${(() => { const g = new Map(); for (const x of P4.rows) { if (P4.koHv.includes(C.SP[x.t.sp].jp) || x.hv.ko.n === 1 && x.hv.ko.p >= 0.9999) continue; const k = x.hv.ko.text.replace(/\((.*)\)/, '（$1）'); if (!g.has(k)) g.set(k, []); const jp = C.SP[x.t.sp].jp; if (!g.get(k).includes(jp)) g.get(k).push(jp); } return '残りは、' + [...g].map(([k, v]) => `${v.join('・')}が${k}`).join('、'); })()}。ドレインキッスは単体技なのでワイドガードに止められず、D-2のロンドで削れたニンフィア（H4、HP${syl.hp}）も、ミライドン（H4）を倒せば${P4.healMir}回復し、HPの${Math.round(P4.healMir / syl.hp * 100)}%を取り戻す。ぼうぎょ・とくぼうも+${UP}になるので、撃たれて減ったHPでも次の1発を耐えやすく、回復と合わせて場に居座りやすい。すばやさは+${UP}（{{spe sylveon modest 252 +1}}）にとどまるので、回復が相手の攻撃より先に入るとは限らない。普通のロンドの上昇（+${UP}）と比べると、味方撃ちのとくこうの上昇は${W / UP}倍になる。</p>`;
  const sameKO = P4.koBz.join('・') === P4.koHv.join('・');
  h += `<p class="prose small" style="margin-top:6px">グレイシアの+${W}のふぶきが確定1発にする相手は${sameKO ? 'ハイパーボイスと同じ' : P4.koBz.join('・')}。ニンフィアにない打点は2つある。1つはフェアリー技を半減するモロバレル（HB特化）への抜群で、ふぶきは${rg(P4.amB)}、ハイパーボイスは${rg(P4.amH)}。もう1つはフリーズドライ（水に抜群）で、H252のカイオーガにも${rg(P4.fd)}。</p>`;
  h += '<p class="prose small" style="margin-top:6px">味方を撃つロンドは相手側に向けた技ではないので、相手のサイコフィールド・テイルアーマー・ビビッドボディ・じょおうのいげん・ファストガードでは止まらない。一方、相手のこのゆびとまれ・いかりのこなが先に動くと、味方を狙ったロンドも引き寄せられる。引き寄せられたロンドが相手に当たればステップエールの上昇は起きるが、味方は撃たれないので、ほけんは発動しない。誘導より先に撃つなら、D-2をおくびょう H252 S252・こうげきの個体値0にする（S{{spe draffia timid 252}}）。ドーブル（{{spe smeargle jolly 252}}）、いじっぱりのオーガポン（{{spe ogerpon adamant 252}}）、ウルガモス（{{spe volcarona timid 252}}）より速く、カイリューのしんそくにも先に動ける。ようきのオーガポンとは同速。代わりに、とくぼうには振れない。</p>';
  h += '<p class="prose small" style="margin-top:6px">代わりに、味方撃ちのターンはドラフィアが相手を削らず、撃たれた味方はHPが減ったまま同じターンの攻撃を受ける。急所（1/24）に当たると、D-2のロンドでもH4のニンフィアは{{dmg D2 rondo sylveon_cs crit ko}}、H252のニンフィアも{{dmg D2 rondo sylveon_hc crit ko}}になる（ゆきの下のグレイシアなら急所でも{{dmg D2 rondo glaceon_cs snow crit pct}}）。ねこだましで怯むとロンドもほけんも空振りになり、味方がまもるで防ぐと攻撃が成功しないので、上昇もほけんも起きない。相手のものまねハーブには、ほけんの分も含めたA+3・B+1・C+3・D+1・S+1をまとめて写される（§3.8）。</p>';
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
