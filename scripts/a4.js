/* A4縦4枚の対戦資料（PDF）を作る。
   templates/a4.html の <!--@NAME--> を埋め、{{…}} トークンをWeb版と同じ計算で解決し、
   印刷用HTMLを dist/draffia-a4.html に、PDF を pdf/draffia-battle.pdf に書き出す（ヘッドレス Chromium で印刷）。
   使い方: npm run pdf */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const P = (...a) => path.join(ROOT, ...a);
const T = require('./tokens.js');
const CFG = require('../src/report.config.js');
const EEV = require('./eevees.js');

let html = fs.readFileSync(P('templates/a4.html'), 'utf8');

/* 対面表（Web版 §2.1 の tbl-s-match）から判定ごとの相手を集める */
const body = fs.readFileSync(P('templates/body.html'), 'utf8');
const tbl = body.slice(body.indexOf('id="tbl-s-match"'), body.indexOf('</table>', body.indexOf('id="tbl-s-match"')));
const rows = [...tbl.matchAll(/<th class="rowh">([^<]+)<\/th><td><span class="v (v-good|v-mid|v-bad)">([^<]+)<\/span>/g)].map(m => ({name: m[1], cls: m[2], label: m[3]}));
if (rows.length !== 20) throw new Error('対面表の行数が想定外: ' + rows.length);
const groups = ['v-good', 'v-mid', 'v-bad'].map(c => rows.filter(r => r.cls === c));
const tally = groups.map(g => g.length ? `${g[0].label}${g.length}` : '').filter(Boolean).join('・');
const list = groups.filter(g => g.length).map(g => `<p><span class="v ${g[0].cls}">${g[0].label}</span>${g.map(r => r.name).join('、')}</p>`).join('\n      ');

/* 21位以下の相手（Web版 表2-1b の tbl-s-watch）を判定ごとにまとめる */
const tblOf = (id) => { const i = body.indexOf(`id="${id}"`); if (i < 0) throw new Error('表がない: ' + id); return body.slice(i, body.indexOf('</table>', i)); };
const VORD = ['v-bad', 'v-good', 'v-mid'];
const wRows = [...tblOf('tbl-s-watch').matchAll(/<th class="rowh">([^<]+)<\/th><td><span class="v (v-good|v-mid|v-bad)">([^<]+)<\/span>/g)].map(m => ({name: m[1], cls: m[2], label: m[3]}));
if (wRows.length < 8) throw new Error('表2-1bの行数が想定外: ' + wRows.length);
const watch = VORD.map(c => wRows.filter(r => r.cls === c)).filter(g => g.length)
  .map(g => `<span class="v ${g[0].cls}">${g[0].label}${g.length}</span>${g.map(r => r.name).join('、')}`).join('　');

/* ダブル関係表（Web版 §3.1 の tbl-d-rel）：有利・不利の相手と五分の数 */
const dRows = [...tblOf('tbl-d-rel').matchAll(/<th class="rowh">([^<]+)<\/th><td><span class="v (v-good|v-mid|v-bad)">([^<]+)<\/span>/g)].map(m => ({name: m[1], cls: m[2], label: m[3]}));
if (dRows.length !== 30) throw new Error('関係表の行数が想定外: ' + dRows.length);
const dOf = (c) => dRows.filter(r => r.cls === c);
const drel = ['v-good', 'v-bad'].filter(c => dOf(c).length).map(c => `<span class="v ${c}">${dOf(c)[0].label}${dOf(c).length}</span>${dOf(c).map(r => r.name).join('、')}`).join('　')
  + `　ほかの${dOf('v-mid').length}体は五分（相方／警戒の${dOf('v-mid').filter(r => r.label !== '五分').length}体を含む）。`;

/* 実験③（tbl-exp5）：タスキ型S-5の判定と、S-1から入れ替わる相手 */
const RK = {'v-good': 2, 'v-mid': 1, 'v-bad': 0};
const xRows = [...tblOf('tbl-exp5').matchAll(/<th class="rowh">([^<]+)<\/th><td><span class="v (v-good|v-mid|v-bad) c1">[^<]+<\/span><\/td><td><span class="v (v-good|v-mid|v-bad) c5">([^<]+)<\/span>/g)]
  .map(m => ({name: m[1], c1: m[2], c5: m[3], l5: m[4]}));
if (xRows.length !== 20) throw new Error('実験③の行数が想定外: ' + xRows.length);
const lab5 = {}; xRows.forEach(r => { lab5[r.c5] = r.l5; });
const tally5 = ['v-good', 'v-mid', 'v-bad'].map(c => [c, xRows.filter(r => r.c5 === c).length]).filter(([, n]) => n).map(([c, n]) => `${lab5[c]}${n}`).join('・');
const up5 = xRows.filter(r => RK[r.c5] > RK[r.c1]).map(r => r.name), down5 = xRows.filter(r => RK[r.c5] < RK[r.c1]).map(r => r.name);
const exp5 = `S-5（タスキ）なら${tally5}。S-1よりよくなるのは${up5.join('・')}${down5.length ? `、悪くなるのは${down5.join('・')}` : ''}`;

/* 輪舞の相棒比較（Web版 表3-2 と同じ計算）：各種族の最初の相手だけ */
let eev = '';
for (const r of EEV.rows()) {
  const h = r.hits[0];
  eev += `<tr><th>${r.jp}</th><td class="n">${r.spe0}→${r.spe2}</td><td>${r.mv}<span class="to">→ ${h.label}</span></td><td class="n">${EEV.rg(h.res)}</td><td>${r.short}</td></tr>`;
}
const P4 = EEV.plus4();

/* 習得技の評価（Web版 §1.6 の表）をそのまま使う */
const mvStart = body.indexOf('1.6</span>習得技の評価');
const mvTbl = body.slice(body.indexOf('<tbody>', mvStart), body.indexOf('</tbody>', mvStart));
const moveRows = [...mvTbl.matchAll(/<tr( class="grp")?>([\s\S]*?)<\/tr>/g)].map(m => {
  if (m[1]) return `<tr class="grp"><td colspan="5">${m[2].replace(/<[^>]+>/g, '').trim()}</td></tr>`;
  const cells = [...m[2].matchAll(/<(th|td)[^>]*>([\s\S]*?)<\/\1>/g)].map(c => c[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
  if (cells.length !== 5) throw new Error('習得技の行の形が想定外: ' + m[2].slice(0, 80));
  cells[4] = cells[4].replace(/実験記録[①-⑩]参照。?/g, '').replace(/（§[^）]*）/g, '').trim();
  return `<tr><th>${cells[0]}</th><td>${cells[1]}</td><td class="c">${cells[2]}</td><td class="c">${cells[3]}</td><td>${cells[4]}</td></tr>`;
}).join('\n');
if ((moveRows.match(/<tr><th>/g) || []).length < 20) throw new Error('習得技の行数が少なすぎる');

/* 採用率の推計（report.config.js）から各項目の1位 */
const top = (grp, key) => { const g = grp.find(x => x[0] === key); return g ? `${g[1][0][0]}（${g[1][0][1]}%）` : '—'; };
let adopt = '<table><thead><tr><th></th><th>シングル</th><th>ダブル</th></tr></thead><tbody>';
for (const k of ['特性', '型', '持ち物', 'テラスタル']) adopt += `<tr><th>${k}</th><td>${top(CFG.adoptS, k)}</td><td>${top(CFG.adoptD, k)}</td></tr>`;
adopt += '</tbody></table>';

const sprite = `<img src="data:image/png;base64,${fs.readFileSync(P('assets/draffia.png')).toString('base64')}" width="150" height="121" alt="ドラフィアの外観">`;
const parts = {SPRITE: sprite, DREL: drel, MATCH_TALLY: tally, MATCH_LIST: list, ADOPT_TOP: adopt, MOVES: moveRows, WATCH: watch, EXP5: exp5, EEVEES: eev,
  WP_KO: P4.koHv.join('・'), WP_HEAL: `${P4.healMir}（HPの${Math.round(P4.healMir / P4.syl.hp * 100)}%）`, WP_AM: EEV.rg(P4.amB), WP_FD: EEV.rg(P4.fd)};
for (const k in parts) {
  const tag = `<!--@${k}-->`;
  if (!html.includes(tag)) throw new Error('missing placeholder ' + k);
  html = html.split(tag).join(parts[k]);
}
html = T.resolve(html).html;
fs.writeFileSync(P('dist/draffia-a4.html'), html);

(async () => {
  const {chromium} = require('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('file://' + P('dist/draffia-a4.html'), {waitUntil: 'networkidle'});
  await page.evaluate(() => document.fonts.ready);
  const fonts = await page.evaluate(() => ['Zen Kaku Gothic New', 'Dela Gothic One', 'IBM Plex Mono'].map(f => [f, document.fonts.check(`12px "${f}"`)]));
  const over = await page.evaluate(() => [...document.querySelectorAll('.page')].map(p => p.scrollHeight - p.clientHeight));
  fs.mkdirSync(P('pdf'), {recursive: true});
  await page.pdf({path: P('pdf/draffia-battle.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true});
  await browser.close();
  console.log('fonts', JSON.stringify(fonts));
  console.log('はみ出し(px)', JSON.stringify(over), over.some(v => v > 0) ? '← ページに収まっていない' : 'OK');
  console.log('written pdf/draffia-battle.pdf', (fs.statSync(P('pdf/draffia-battle.pdf')).size / 1024).toFixed(1) + 'KB');
})();
