// アーティファクトを差分で更新するための置き換え（edit_version の edits）を作る。
// 旧版（公開中の版に当たる commit の dist/draffia.html）と新版から、
//   1. 行単位の差分の塊を求め、前後の文脈行を足して1か所に決まる形にする
//   2. 長い塊（既定 600 文字超）はタグ単位でさらに細かく分け、近い変更（既定 60 文字以内）はまとめる
//   3. 旧版に順に当てると新版と一致し、各 old_text が当てる時点で1か所だけ（重なりも数える）であることを確かめる
// 使い方:
//   git show <公開中の版の commit>:dist/draffia.html > old.html
//   node scripts/artifact-edits.js old.html dist/draffia.html edits.json [長さの上限=600] [まとめる間隔=60] [まとめる行の間隔=2]
//   1回の上限（64件・old_text 64 KiB）を超えるときは、<out>-1.json, -2.json … に分けて書き出す（順に送る）
const fs = require('fs');
const [oldPath, newPath, outPath, limS, gapS, lgapS] = process.argv.slice(2);
if (!outPath) { console.error('使い方: node scripts/artifact-edits.js <old.html> <new.html> <out.json> [600] [60]'); process.exit(1); }
const LIM = +(limS || 600), GAP = +(gapS || 60), LGAP = +(lgapS || 2);
const A = fs.readFileSync(oldPath, 'utf8'), B = fs.readFileSync(newPath, 'utf8');

// 重なりも含めて数える（2以上は2で打ち切る）
function occ(s, x) { let c = 0, i = -1; while ((i = s.indexOf(x, i + 1)) >= 0) { if (++c > 1) break; } return c; }
function lcs(a, b) {
  const n = a.length, m = b.length, dp = Array.from({length: n + 1}, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ops = []; let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { ops.push(['=', a[i]]); i++; j++; }
    else if (j < m && (i === n || dp[i][j + 1] >= dp[i + 1][j])) ops.push(['+', b[j++]]);
    else ops.push(['-', a[i++]]);
  }
  return ops;
}

/* ---------- 1. 行単位の塊 ---------- */
const a = A.split('\n'), b = B.split('\n');
const hunks = []; let cur = null;
// lcs の結果から塊を作る（ai は旧版の行番号）
{
  let ai = 0;
  for (const [op, line] of lcs(a, b)) {
    if (op === '=') { if (cur) { hunks.push(cur); cur = null; } ai++; continue; }
    if (!cur) cur = {ai, del: [], add: []};
    if (op === '-') { cur.del.push(line); ai++; } else cur.add.push(line);
  }
  if (cur) hunks.push(cur);
}
// 間が LGAP 行以下の塊はまとめる
for (let k = hunks.length - 1; k > 0; k--) {
  const p = hunks[k - 1], q = hunks[k], gapStart = p.ai + p.del.length;
  if (q.ai - gapStart <= LGAP) { const gap = a.slice(gapStart, q.ai); p.del.push(...gap, ...q.del); p.add.push(...gap, ...q.add); hunks.splice(k, 1); }
}
let doc = A; const lineEdits = []; let shift = 0;
// 今の doc で、旧版の行 li（0始まり）が始まる文字位置。前の塊で行数が shift だけ変わっている
const posOf = (li) => { const L = doc.split('\n'); let p = 0; for (let i = 0; i < li + shift; i++) p += L[i].length + 1; return p; };
for (const h of hunks) {
  let done = false;
  for (let k = 0; k <= 40 && !done; k++) for (const side of ['pre', 'post']) {
    const pre = side === 'pre' ? a.slice(Math.max(0, h.ai - k), h.ai) : [];
    const end = h.ai + h.del.length, post = side === 'post' ? a.slice(end, end + k) : [];
    const oldT = [...pre, ...h.del, ...post].join('\n'), newT = [...pre, ...h.add, ...post].join('\n');
    // 1か所に決まり、しかもその場所が旧版で塊のある位置で、行の終わりで切れていること
    // （前の塊で書き換わった行を文脈にして別の場所に当たるのと、同じ書き出しの長い行の頭に当たるのを防ぐ）
    const ix = doc.indexOf(oldT), ie = ix + oldT.length;
    // 足すだけ・消すだけの塊は、文脈の行がないと空行が残る（行数がずれる）ので、文脈を必ず付ける
    if ((h.del.length && h.add.length || pre.length + post.length) && occ(doc, oldT) === 1 && ix === posOf(h.ai - pre.length) && (ie === doc.length || doc[ie] === '\n')) {
      doc = doc.replace(oldT, () => newT); lineEdits.push({old_text: oldT, new_text: newT}); shift += h.add.length - h.del.length; done = true; break;
    }
  }
  if (!done) throw new Error('一意に決まらない塊: 行 ' + (h.ai + 1));
}
if (doc !== B) throw new Error('行単位の置き換えを当てた結果が新版と一致しない');

/* ---------- 2. 長い塊を細かく分ける ---------- */
const split = (s) => s.split(/(?=<)|(?<=>)/);
doc = A; const out = [];
for (const e of lineEdits) {
  if (occ(doc, e.old_text) !== 1) throw new Error('塊が1か所に決まらない');
  if (e.old_text.length <= LIM) { doc = doc.replace(e.old_text, () => e.new_text); out.push(e); continue; }
  const hs = doc.indexOf(e.old_text), old = e.old_text;
  const regs = []; let r = null, pos = 0;
  for (const [t, v] of lcs(split(old), split(e.new_text))) {
    if (t === '=') { if (r) { regs.push(r); r = null; } pos += v.length; continue; }
    if (!r) r = {os: pos, oe: pos, nw: ''};
    if (t === '-') { pos += v.length; r.oe = pos; } else r.nw += v;
  }
  if (r) regs.push(r);
  const mg = [];
  for (const x of regs) { const l = mg[mg.length - 1]; if (l && x.os - l.oe <= GAP) { l.nw += old.slice(l.oe, x.os) + x.nw; l.oe = x.oe; } else mg.push({...x}); }
  // 後ろの変更から当てる（前の位置がずれない）。文脈は変更のない部分からだけ取る
  const subs = [];
  for (let k = mg.length - 1; k >= 0; k--) {
    const g = mg[k], lb = k > 0 ? mg[k - 1].oe : 0, rb = k < mg.length - 1 ? mg[k + 1].os : old.length;
    let L = 0, R = 0, s, t, oT, nT;
    for (let it = 0; ; it++) {
      s = Math.max(lb, g.os - L); t = Math.min(rb, g.oe + R);
      oT = old.slice(s, t); nT = old.slice(s, g.os) + g.nw + old.slice(g.oe, t);
      if (oT.length >= 8 && occ(doc, oT) === 1 && doc.indexOf(oT) === hs + s) break;
      if (s === lb && t === rb) throw new Error('細かく分けた置き換えが1か所に決まらない');
      if (it % 2 === 0) L += 8; else R += 8;
    }
    doc = doc.slice(0, hs + s) + nT + doc.slice(hs + t);
    subs.push({old_text: oT, new_text: nT});
  }
  out.push(...subs);
}

/* ---------- 3. 確かめる ---------- */
let d2 = A;
for (const x of out) { if (occ(d2, x.old_text) !== 1) throw new Error('当てる時点で1か所に決まらない: ' + x.old_text.slice(0, 60)); d2 = d2.replace(x.old_text, () => x.new_text); }
if (d2 !== B) throw new Error('当てた結果が新版と一致しない');
if (out.some(x => /<title>/.test(x.old_text))) throw new Error('title に触れる置き換えがある（edit_version では title 引数を使う）');
// 1回の edit_version は64件・old_text 合計 64 KiB まで。超えるときは、順番を保ったまま回に分けて
// <out>-1.json, <out>-2.json … に書き出す（前の回を公開した版を、次の回の base_version にして順に送る）
const KB64 = 64 * 1024, bytes = (x) => Buffer.byteLength(x.old_text);
const batches = [[]]; let cb = 0;
for (const x of out) {
  if (bytes(x) > KB64) throw new Error('1件で old_text が 64 KiB を超える置き換えがある');
  if (batches[batches.length - 1].length >= 64 || cb + bytes(x) > KB64) { batches.push([]); cb = 0; }
  batches[batches.length - 1].push(x); cb += bytes(x);
}
const total = Buffer.byteLength(out.map(x => x.old_text + x.new_text).join(''));
if (batches.length === 1) {
  fs.writeFileSync(outPath, JSON.stringify(out));
  console.log(`一致OK　置き換え ${out.length} 件・old_text ${bytes({old_text: out.map(x => x.old_text).join('')})} バイト・合計 ${total} バイト`);
} else {
  batches.forEach((bt, i) => fs.writeFileSync(outPath.replace(/\.json$/, '') + `-${i + 1}.json`, JSON.stringify(bt)));
  console.log(`一致OK　置き換え ${out.length} 件を${batches.length}回に分けた（${batches.map(bt => bt.length + '件').join('・')}）・合計 ${total} バイト`);
}
