"""ポケモンバトルデータベース（sv.pokedb.tokyo）の個別ページから、技・特性・性格・持ち物・テラスタイプの採用率を読む。

使い方:
  python3 scripts/pokedb.py --rule 0 1002-00 0987-00 > out.json      # ページを取得して読む（0=シングル、1=ダブル）
  python3 scripts/pokedb.py --files dl/s_1002-00.html … > out.json    # 保存済みの HTML を読む

取得は1件ごとに1.5秒あける。出力は {コード: {name, わざ, とくせい, せいかく, もちもの, テラスタイプ}} の JSON。
"""
import json
import re
import sys
import time
import urllib.request

URL = 'https://sv.pokedb.tokyo/pokemon/show/{code}?season={season}&rule={rule}'
LIMIT = {'わざ': 8, 'とくせい': 4, 'せいかく': 3, 'もちもの': 5, 'テラスタイプ': 4}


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
        rule, season = argv[1], '41'
        for i, code in enumerate(argv[2:]):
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
