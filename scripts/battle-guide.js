/* 一般向けのバトルガイド（A4縦2枚）を作る。しょうかいガイドの続きの、戦い方を伝える特集。
   templates/battle-guide.html の <!--@SPRITE--> <!--@ILLUST--> を埋め、{{…}} トークンを解決して
   印刷用HTMLを dist/draffia-battle-guide.html に、PDF を pdf/draffia-battle-guide.pdf に書き出す（ヘッドレス Chromium で印刷）。
   A4資料（pdf/draffia-battle.pdf、scripts/a4.js）とは別物。
   使い方: npm run pdf（A4資料・しょうかいガイド・世界線と続けて作る） */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const P = (...a) => path.join(ROOT, ...a);
const T = require('./tokens.js');

let html = fs.readFileSync(P('templates/battle-guide.html'), 'utf8');
const b64 = (f) => fs.readFileSync(P(f)).toString('base64');
const parts = {
  SPRITE: `<img src="data:image/png;base64,${b64('assets/draffia.png')}" width="144" height="116" alt="ドラフィアのドット絵">`,
  ILLUST: `<img src="data:image/jpeg;base64,${b64('assets/draffia-sylveon.jpg')}" width="1400" height="1074" alt="草むらで寝転ぶニンフィアに、ドラフィアが頬を寄せているイラスト">`,
};
for (const k in parts) {
  const tag = `<!--@${k}-->`;
  if (!html.includes(tag)) throw new Error('missing placeholder ' + k);
  html = html.split(tag).join(parts[k]);
}
html = T.resolve(html).html;
if (/\{\{|<!--@/.test(html)) throw new Error('unresolved token or placeholder in battle-guide');
fs.writeFileSync(P('dist/draffia-battle-guide.html'), html);

(async () => {
  const {chromium} = require('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('file://' + P('dist/draffia-battle-guide.html'), {waitUntil: 'networkidle'});
  await page.evaluate(() => document.fonts.ready);
  // Google Fonts から読めたか（読めないと IPA ゴシックで代わりに出る）。document.fonts.check は
  // 分割されたフォントの使っていない範囲まで見て false を返すので、読み込めた面があるかで見る
  const fonts = await page.evaluate((list) => list.map(f => [f, [...document.fonts].some(x => x.family.replace(/["']/g, '') === f && x.status === 'loaded')]), ['Dela Gothic One', 'Zen Kaku Gothic New', 'Barlow Condensed']);
  const over = await page.evaluate(() => [...document.querySelectorAll('.page')].map(p => p.scrollHeight - p.clientHeight));
  fs.mkdirSync(P('pdf'), {recursive: true});
  await page.pdf({path: P('pdf/draffia-battle-guide.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true});
  await browser.close();
  console.log('fonts', JSON.stringify(fonts));
  console.log('はみ出し(px)', JSON.stringify(over), over.some(v => v > 0) ? '← ページに収まっていない' : 'OK');
  console.log('written pdf/draffia-battle-guide.pdf', (fs.statSync(P('pdf/draffia-battle-guide.pdf')).size / 1024).toFixed(1) + 'KB');
})();
