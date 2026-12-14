#!/usr/bin/env node
/* 判定ラベルの変化と、手で直す必要がありそうな箇所を一覧にする。
 *
 *   node scripts/verdict-diff.js            … HEAD と作業ツリーを比べる
 *   node scripts/verdict-diff.js 02ce0ab    … その commit と作業ツリーを比べる
 *   node scripts/verdict-diff.js A B        … commit A と commit B を比べる
 *
 * 判定の表（§2.1・表2-1b・§3.1・表3-1b・実験③）と世界線PDFの手書きの判定を読み、
 * 変わった相手ごとに、名前が出てくる行をテンプレート・スクリプト・設定から拾って並べる。
 * 名前の出てこない「まとめ文」（表のすぐ後の段落）も、変わった表ごとに出す。
 * 何を直すかは LESSONS.md の「同じ事実を書いている場所」を見る。直すのは人（エージェント）で、このスクリプトは何も書き換えない。
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const [baseRef = 'HEAD', targetRef = null] = process.argv.slice(2);

function read(ref, file) {
  if (!ref) return fs.readFileSync(path.join(ROOT, file), 'utf8');
  try {
    return execFileSync('git', ['show', `${ref}:${file}`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
  } catch (e) {
    return '';
  }
}

const TABLES = {
  'tbl-s-match': '§2.1 表2-1（シングル上位20）',
  'tbl-s-watch': '§2.1 表2-1b（シングル21位以下）',
  'tbl-d-rel': '§3.1 関係表（ダブル上位30）',
  'tbl-d-watch': '§3.1 表3-1b（ダブル31位以下）',
  'tbl-exp5': '§6.4 実験記録③（c1＝S-1、c5＝S-5）',
};
const LABEL = /<span class="v (v-good|v-mid|v-bad)([^"]*)">([^<]+)<\/span>/g;

/* body.html の判定表：{表id: {相手: {列: ラベル}}} */
function bodyVerdicts(html) {
  const out = {};
  for (const id of Object.keys(TABLES)) {
    const at = html.indexOf(`id="${id}"`);
    if (at < 0) continue;
    const tbl = html.slice(at, html.indexOf('</table>', at));
    const rows = {};
    for (const tr of tbl.split('<tr').slice(1)) {
      const name = (tr.match(/<th class="rowh"[^>]*>([^<]+)<\/th>/) || [])[1];
      if (!name) continue;
      const cols = {};
      let i = 0;
      for (const m of tr.matchAll(LABEL)) cols[m[2].trim() || `#${i}`] = m[3], i++;
      rows[name] = cols;
    }
    out[id] = rows;
  }
  return out;
}

/* 世界線PDF：ロンドなしの手書きの判定（鉢巻・スカーフ） */
function ifVerdicts(html) {
  const rows = {};
  for (const m of html.matchAll(/<tr data-real="([^"]+)">([\s\S]*?)<\/tr>/g)) {
    const labels = [...m[2].matchAll(LABEL)].map((x) => x[3]);
    rows[m[1]] = { 鉢巻: labels[0], スカーフ: labels[1] };
  }
  return { ifworld: rows };
}

const before = { ...bodyVerdicts(read(baseRef, 'templates/body.html')), ...ifVerdicts(read(baseRef, 'templates/ifworld.html')) };
const after = { ...bodyVerdicts(read(targetRef, 'templates/body.html')), ...ifVerdicts(read(targetRef, 'templates/ifworld.html')) };
const TITLE = { ...TABLES, ifworld: '世界線PDF（ロンドなしの手書きの判定）' };

const changes = [];
for (const id of Object.keys(TITLE)) {
  const b = before[id] || {};
  const a = after[id] || {};
  for (const name of new Set([...Object.keys(b), ...Object.keys(a)])) {
    if (!b[name]) { changes.push({ id, name, what: '行を追加' }); continue; }
    if (!a[name]) { changes.push({ id, name, what: '行を削除' }); continue; }
    for (const col of new Set([...Object.keys(b[name]), ...Object.keys(a[name])])) {
      if (b[name][col] !== a[name][col]) {
        const c = col.startsWith('#') ? '' : `［${col}］`;
        changes.push({ id, name, what: `${c}${b[name][col] || '—'} → ${a[name][col] || '—'}` });
      }
    }
  }
}

const where = targetRef ? targetRef : '作業ツリー';
console.log(`判定の変化（${baseRef} → ${where}）`);
if (!changes.length) {
  console.log('  なし。判定ラベルは変わっていない。数値の前後の言い回しは git diff notes/claims.md で見る。');
  process.exit(0);
}
for (const id of Object.keys(TITLE)) {
  const cs = changes.filter((c) => c.id === id);
  if (!cs.length) continue;
  console.log(`\n■ ${TITLE[id]}`);
  for (const c of cs) console.log(`  ${c.name}　${c.what}`);
}

/* 変わった表のすぐ後の段落（キャプション・まとめ文）。名前が書かれていなくても、件数や顔ぶれを言っていることが多い */
const bodyLines = read(targetRef, 'templates/body.html').split('\n');
const changedTables = [...new Set(changes.map((c) => c.id))].filter((id) => TABLES[id]);
if (changedTables.length) {
  console.log('\n■ 変わった表のすぐ後の段落（顔ぶれ・件数を手で書いていないか見る）');
  for (const id of changedTables) {
    const start = bodyLines.findIndex((l) => l.includes(`id="${id}"`));
    if (start < 0) continue;
    let i = bodyLines.findIndex((l, k) => k > start && l.includes('</table>'));
    let shown = 0;
    while (++i < bodyLines.length && shown < 3) {
      const l = bodyLines[i];
      if (/<h[2-4]|<table|<\/section|class="panel|<details/.test(l)) break;
      const text = l.replace(/<[^>]+>/g, '').trim();
      if (!text) continue;
      console.log(`  templates/body.html:${i + 1}　${text.slice(0, 160)}${text.length > 160 ? '…' : ''}`);
      shown++;
    }
  }
  if (changedTables.includes('tbl-s-match')) {
    console.log('  templates/ifworld.html　結論の文と、鉢巻・スカーフの集計の補足（「有利の2体は…」など）');
  }
}

/* 変わった相手の名前が出てくる行 */
const FILES = [
  'templates/body.html', 'templates/a4.html', 'templates/ifworld.html', 'templates/guide.html', 'templates/review.md',
  'scripts/build.js', 'scripts/a4.js', 'scripts/ifworld.js', 'scripts/eevees.js', 'src/report.config.js',
];
const variants = (name) => [...new Set([name, name.replace(/\(.+?\)$/, ''), name.replace('バドレックス', 'バド')])];
const names = [...new Set(changes.map((c) => c.name))];
console.log('\n■ 変わった相手の名前が出てくる行（判定と食い違う言い回しが残っていないか見る）');
const texts = Object.fromEntries(FILES.map((f) => [f, read(targetRef, f).split('\n')]));
for (const name of names) {
  console.log(`\n  ◆ ${name}`);
  let hits = 0;
  for (const f of FILES) {
    texts[f].forEach((line, k) => {
      for (const v of variants(name)) {
        let at = line.indexOf(v);
        if (at < 0) continue;
        const isRow = line.includes(`class="rowh">${name}<`) || line.includes(`data-real="${name}"`);
        const text = line.replace(/<[^>]+>/g, '');
        at = text.indexOf(v);
        const snip = text.slice(Math.max(0, at - 40), at + v.length + 50).trim();
        console.log(`    ${f}:${k + 1}${isRow ? '（表の行）' : ''}　…${snip}…`);
        hits++;
        break;
      }
    });
  }
  if (!hits) console.log('    （どこにも出てこない）');
}
console.log('\n次に：上の行を1つずつ読み、判定と合わない言い回しを直す。名前の出てこない場所（§0 の件数、評価・順位、改訂記録）は LESSONS.md の地図で見る。');
