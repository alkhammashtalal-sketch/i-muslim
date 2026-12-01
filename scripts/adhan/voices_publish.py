# Decision 425 (Talal 1 Dec 15:32): the muezzins of decision 411 as choices in the app. From each muezzin's produced
# WAVs (scripts/adhan/voice_candidates.py, -16 LUFS, mono 44.1 kHz) to the server's sound files and manifest entries,
# the way Egypt's recording is served (downloaded on the phone when chosen; never in the app's bundle):
#   adhan-short--<k> / adhan-fajr-short--<k>   CAF IMA4 44.1 kHz (iPhone notification, under 30 s) + M4A AAC 128k (Android)
#   adhan-full--<k> / adhan-fajr-full--<k>     M4A AAC 128k (in the app, both systems)
#   adhan-alarm--<k> / adhan-fajr-alarm--<k>   CAF IMA4 22.05 kHz (iPhone AlarmKit, as Doha's and Egypt's alarm files)
# A muezzin whose Fajr clip passes 30 s (`--full-only-fajr`) gets no adhan-fajr-short: he is offered for the full adhan
# only (adhan-prefs.ts FULL_ONLY). The manifest takes files up to 5,000,000 bytes (alert-sounds.ts fileProblem): Hakim's
# Fajr adhan (342 s) is encoded at 112 kb/s by hand after this script (decision 425).
#   python3 -I scripts/adhan/voices_publish.py <produced dir> <web/public/sounds> <sources.json>
import hashlib, json, os, subprocess, sys, wave

prod, out, src_path = sys.argv[1:4]
SRC = json.load(open(src_path, encoding='utf-8'))
man_path = os.path.join(out, 'manifest.json')
man = json.load(open(man_path, encoding='utf-8'))


def seconds(wav):
    with wave.open(wav, 'rb') as w: return round(w.getnframes() / w.getframerate(), 2)


def make(wav, name, fmt):
    dst = os.path.join(out, name)
    if fmt == 'caf44': subprocess.run(['afconvert', '-f', 'caff', '-d', 'ima4@44100', wav, dst], check=True)
    elif fmt == 'caf22': subprocess.run(['afconvert', '-f', 'caff', '-d', 'ima4@22050', wav, dst], check=True)
    else: subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '128000', wav, dst], check=True)
    b = open(dst, 'rb').read()
    return {'path': f'/sounds/{name}', 'sha256': hashlib.sha256(b).hexdigest(), 'bytes': len(b), 'seconds': seconds(wav)}


ids = set()
for k, s in SRC.items():
    d = os.path.join(prod, k)
    for kind in ('regular', 'fajr'):
        fj = 'fajr-' if kind == 'fajr' else ''
        credit = {'source': s[kind]['title'], 'url': s[kind]['url'], 'license': s['license']}
        entries = []
        if not (kind == 'fajr' and s.get('full_only_fajr')):
            short = os.path.join(d, f'{kind}-short.wav')
            assert seconds(short) < 30, (k, kind, seconds(short))
            entries.append((f'adhan-{fj}short--{k}', {'ios': make(short, f'adhan-{fj}short--{k}.caf', 'caf44'), 'android': make(short, f'adhan-{fj}short--{k}.m4a', 'm4a')}))
        full = os.path.join(d, f'{kind}-full.wav')
        m4a = make(full, f'adhan-{fj}full--{k}.m4a', 'm4a')
        entries.append((f'adhan-{fj}full--{k}', {'ios': m4a, 'android': m4a}))
        entries.append((f'adhan-{fj}alarm--{k}', {'ios': make(full, f'adhan-{fj}alarm--{k}.caf', 'caf22')}))
        for i, files in entries:
            ids.add(i)
            man['sounds'] = [e for e in man['sounds'] if e['id'] != i] + [{'id': i, 'approved': True, 'files': files, 'credit': credit}]
man['sounds'].sort(key=lambda e: e['id'])
json.dump(man, open(man_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
open(man_path, 'a').write('\n')
print(len(ids), 'entries;', sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out) if '--' in f and 'egypt' not in f), 'bytes')
