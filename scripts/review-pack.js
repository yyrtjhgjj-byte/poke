/* ピア・レビュー用の資料を作る。
   templates/review.md（レビューの依頼・仕様・前提・論点。{{…}} トークン可）に、
   dist/draffia.html の §0〜§7 を Markdown に起こした全文を付け、review/draffia-peer-review.md に書き出す。
   計算機・表紙の写真・研究員メモ・改訂記録・§8 記録庫は外す。
   使い方: npm run review（先に npm run build） */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const P = (...a) => path.join(ROOT, ...a);
const T = require('./tokens.js');

const SECTIONS = ['abstract', 'specimen', 'singles', 'doubles', 'training', 'teams', 'lab', 'forecast'];

(async () => {
  const {chromium} = require('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('file://' + P('dist/draffia.html'), {waitUntil: 'load'});
  const body = await page.evaluate((ids) => {
    const SKIP = 'script,style,svg,canvas,input,select,button,textarea,option,details.rev,.memo-row,figure.specimen,figure.obs,.rkscale,.eyebrow,.ticks,.no-review';
    const BLOCK = new Set(['P', 'DIV', 'SECTION', 'H1', 'H2', 'H3', 'H4', 'H5', 'UL', 'OL', 'LI', 'TABLE', 'FIGURE', 'FIGCAPTION', 'HEADER', 'FOOTER',
      'DETAILS', 'SUMMARY', 'BLOCKQUOTE', 'DL', 'DT', 'DD', 'ARTICLE', 'ASIDE', 'NAV', 'FORM', 'FIELDSET']);
    const sq = (s) => s.replace(/[ \t\r\n ]+/g, ' ').trim();
    const skip = (e) => e.matches && e.matches(SKIP);
    function inline(n) {
      if (n.nodeType === 3) return n.nodeValue;
      if (n.nodeType !== 1 || skip(n)) return '';
      if (n.tagName === 'BR') return ' / ';
      if (n.tagName === 'IMG') return n.alt ? `［図：${n.alt}］` : '';
      let s = [...n.childNodes].map(inline).join('');
      if (n.classList.contains('grade')) s = '総合評価 ' + s;
      // 表示上は離れている要素（inline-block・flex の子など）は空白で区切る
      if (!BLOCK.has(n.tagName) && getComputedStyle(n).display !== 'inline') s = ' ' + s + ' ';
      if (n.classList.contains('ko') || n.classList.contains('muted') || n.classList.contains('tag')) s = ' ' + s + ' ';
      if ((n.tagName === 'B' || n.tagName === 'STRONG') && sq(s)) s = `**${sq(s)}**`;
      if (BLOCK.has(n.tagName)) s = ' ' + s + ' ';
      return s;
    }
    const hasBlock = (e) => [...e.children].some(c => !skip(c) && BLOCK.has(c.tagName));
    function table(t) {
      const grid = [];
      [...t.rows].forEach((tr, r) => {
        grid[r] = grid[r] || [];
        let c = 0;
        for (const cell of tr.cells) {
          while (grid[r][c] !== undefined) c++;
          const txt = sq(inline(cell)).replace(/\|/g, '｜') || ' ';
          const rs = cell.rowSpan || 1, cs = cell.colSpan || 1;
          for (let i = 0; i < rs; i++) for (let j = 0; j < cs; j++) { grid[r + i] = grid[r + i] || []; grid[r + i][c + j] = j ? ' ' : txt; }  // 縦の結合は各行に同じ内容、横の結合は空欄
          c += cs;
        }
      });
      const w = Math.max(...grid.map(r => r.length));
      const rows = grid.map(r => { const a = []; for (let i = 0; i < w; i++) a.push(r[i] === undefined ? ' ' : r[i]); return '| ' + a.join(' | ') + ' |'; });
      const head = t.tHead ? t.tHead.rows.length : 1;
      rows.splice(head, 0, '|' + ' --- |'.repeat(w));
      return rows.join('\n');
    }
    function block(e, depth) {
      if (skip(e)) return '';
      const tag = e.tagName;
      if (/^H[1-5]$/.test(tag)) return `\n\n${'#'.repeat(Math.min(6, +tag[1] + 1))} ${tag === 'H2' ? CH + ' ' : ''}${sq(inline(e))}\n\n`;
      if (tag === 'TABLE') return '\n\n' + table(e) + '\n\n';
      if (tag === 'UL' || tag === 'OL') {
        return '\n\n' + [...e.children].filter(li => li.tagName === 'LI' && !skip(li)).map((li, i) => {
          const sub = [...li.children].filter(c => c.tagName === 'UL' || c.tagName === 'OL');
          const own = sq([...li.childNodes].filter(c => !sub.includes(c)).map(inline).join(''));
          const mark = tag === 'OL' ? `${i + 1}.` : '-';
          return '  '.repeat(depth) + `${mark} ${own}` + sub.map(s => '\n' + block(s, depth + 1).replace(/^\n+|\n+$/g, '')).join('');
        }).join('\n') + '\n\n';
      }
      if (tag === 'DL') return '\n\n' + [...e.querySelectorAll('dt')].filter(dt => !skip(dt)).map(dt => { let dd = dt.nextElementSibling; return `- **${sq(inline(dt))}**：${dd && dd.tagName === 'DD' ? sq(inline(dd)) : ''}`; }).join('\n') + '\n\n';
      if (!hasBlock(e)) { const s = sq(inline(e)); return s ? `\n\n${s}\n\n` : ''; }
      // ブロックを含む要素：計算機の小節（h3 に「計算機」）は次の見出しまで外す
      let out = '', off = false;
      for (const c of e.childNodes) {
        if (c.nodeType === 3) { const s = sq(c.nodeValue); if (s) out += `\n\n${s}\n\n`; continue; }
        if (c.nodeType !== 1) continue;
        if (/^H[23]$/.test(c.tagName)) off = /計算機/.test(c.textContent);
        if (off) continue;
        out += BLOCK.has(c.tagName) ? block(c, depth) : (sq(inline(c)) ? `\n\n${sq(inline(c))}\n\n` : '');
      }
      return out;
    }
    let CH = '';
    return ids.map((id, i) => { CH = '§' + i; return block(document.getElementById(id), 0); }).join('\n\n');
  }, SECTIONS);
  await browser.close();

  const full = body.replace(/\n{3,}/g, '\n\n').replace(/[ \t]+\n/g, '\n').trim();
  let head = fs.readFileSync(P('templates/review.md'), 'utf8');
  const SEP = '\n<!--REVIEW-SPLIT-->\n';
  const tables = (fs.readFileSync(P('dist/draffia.html'), 'utf8').match(/<table[^>]*id="tbl-[\s\S]*?<\/table>/g) || []).join('\n');
  head = T.resolve(head + SEP + tables).html.split(SEP)[0];
  if (/\{\{/.test(head)) throw new Error('templates/review.md に解決されないトークンがある');
  const out = head.trimEnd() + '\n\n' + full + '\n';
  fs.mkdirSync(P('review'), {recursive: true});
  fs.writeFileSync(P('review/draffia-peer-review.md'), out);
  console.log('written review/draffia-peer-review.md', (Buffer.byteLength(out) / 1024).toFixed(1) + 'KB', out.length + '字');
})();
