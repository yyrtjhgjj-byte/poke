"""ポケモンバトルデータベース（sv.pokedb.tokyo）の個別ページから、技・特性・性格・持ち物・テラスタイプの採用率を読む。

使い方:
  python3 scripts/pokedb.py --rule 0 1002-00 0987-00 > out.json      # ページを取得して読む（0=シングル、1=ダブル）
  python3 scripts/pokedb.py --rule 1 --season 25 0903-00 > out.json  # シーズンを指定する（既定は41）
  python3 scripts/pokedb.py --files dl/s_1002-00.html … > out.json    # 保存済みの HTML を読む

取得は1件ごとに1.5秒あける。出力は {コード: {name, わざ, とくせい, せいかく, もちもの, テラスタイプ, 同じチーム}} の JSON。
同じチームは、一緒に使われているポケモンの上位10体（[図鑑コード, 名前] の順位順。割合はページに無い）。
"""
import json
import re
import sys
import time
import urllib.request

URL = 'https://sv.pokedb.tokyo/pokemon/show/{code}?season={season}&rule={rule}'
LIMIT = {'わざ': 8, 'とくせい': 4, 'せいかく': 3, 'もちもの': 5, 'テラスタイプ': 4}
# ページの名前ではフォルムが分からないものを、図鑑コードで書き分ける
FORM = {'0898-01': '白バドレックス', '0898-02': '黒バドレックス', '0892-00': '一撃ウーラオス',
        '0892-01': '連撃ウーラオス', '0645-00': '化身ランドロス', '0645-01': '霊獣ランドロス',
        '0641-00': '化身トルネロス', '0641-01': '霊獣トルネロス', '0901-01': 'アカツキガチグマ',
        '0888-01': 'ザシアン(王)', '0889-01': 'ザマゼンタ(王)', '0128-01': 'ケンタロス(パルデア)'}


def teammates(html):
    i = html.find('<h3 class="m-0 is-size-7">同じチーム</h3>')
    if i < 0:
        return []
    seg = html[i:html.find('</table>', i)]  # 最初の表だけが同じチーム（後ろに別の順位表が続く）
    out = []
    for row in re.findall(r'<tr>(.*?)</tr>', seg, re.S):
        m = re.search(r'href="/pokemon/show/([0-9]{4}-[0-9]{2})\?rule=[0-9]">\s*([^<]+?)\s*</a>', row)
        if m:
            out.append([m.group(1), FORM.get(m.group(1), m.group(2).strip())])
    return out


def text(seg):
    seg = re.sub(r'<(script|style|svg)[^>]*>.*?</\1>', ' ', seg, flags=re.S)
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', seg))


def parse(html):
    title = re.search(r'<title>(.*?)</title>', html, re.S).group(1).strip()
    rec = {'name': title.split('の使用率')[0]}
    starts = [m.start() for m in re.finditer(r'pokemon-trend-card-title', html)][:6]
    for k, st in enumerate(starts[:5]):
        seg = text(html[st:starts[k + 1]])
        key = next((x for x in LIMIT if seg.startswith('pokemon-trend-card-title"> ' + x)), None)
        if not key:
            continue
        body = seg.split(key, 1)[1]
        if key == 'わざ':
            items = re.findall(r'([^\s0-9%][^%]*?) ([0-9.]+) %', body)
        else:
            items = re.findall(r'(?:^|\s)[0-9]+ ([^0-9%]+?) ([0-9.]+) %', body)
        seen = []
        for name, pct in items:
            name = re.sub(r'\s*\(.*?\)\s*', '', name).replace('リスト表示', '').strip()
            if name and name not in [x[0] for x in seen]:
                seen.append((name, pct))
        rec[key] = seen[:LIMIT[key]]
    rec['同じチーム'] = teammates(html)
    missing = [k for k in LIMIT if not rec.get(k)]
    if missing:
        rec['missing'] = missing
    return rec


def main(argv):
    out = {}
    if argv[:1] == ['--files']:
        for path in argv[1:]:
            code = re.search(r'(\d{4}-\d{2})', path).group(1)
            with open(path, 'rb') as f:
                out[code] = parse(f.read().decode('utf-8', 'replace'))
    elif argv[:1] == ['--rule'] and len(argv) > 2:
        rule, season, codes = argv[1], '41', argv[2:]
        if codes[:1] == ['--season'] and len(codes) > 2:
            season, codes = codes[1], codes[2:]
        for i, code in enumerate(codes):
            if i:
                time.sleep(1.5)
            req = urllib.request.Request(URL.format(code=code, season=season, rule=rule),
                                         headers={'User-Agent': 'Mozilla/5.0 (compatible; research-client)'})
            with urllib.request.urlopen(req, timeout=60) as r:
                out[code] = parse(r.read().decode('utf-8', 'replace'))
    else:
        sys.exit(__doc__)
    sys.stdout.reconfigure(encoding='utf-8')
    json.dump(out, sys.stdout, ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main(sys.argv[1:])
