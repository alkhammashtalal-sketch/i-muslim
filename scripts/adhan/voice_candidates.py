# Decision 411 item 3 (Talal 1 Dec 03:03): the candidate voices for the listening page, not the app.
# One muezzin's four files from two continuous recordings (decision 411 item 3; add267 §2 acceptance):
#   regular-full / fajr-full: the adhan alone, cut in the silence before the first «الله أكبر» and after the last
#   «لا إله إلا الله»'s echo; regular-short: the opening «الله أكبر» (four, or the first two when four pass 29.5 s);
#   fajr-short: the tathwib twice, from the pause after the second «حي على الفلاح» to the pause after the second
#   «الصلاة خير من النوم» (as scripts/adhan/fajr_clip.py). Nothing spliced, no tempo or pitch change: a cut, a 10 ms fade
#   in, a fade out inside the echo, one linear gain per file to -16 LUFS, mono 44.1 kHz.
#   <venv with numpy, soundfile, pyloudnorm, scipy>/bin/python -I scripts/adhan/voice_candidates.py <key> <regular.wav> <fajr.wav> <phrases.json> <regular name> <fajr name> <relay out> <caf out>
import json, os, subprocess, sys
import numpy as np, soundfile as sf, pyloudnorm
from scipy.signal import resample_poly
from math import gcd

key, reg_wav, fajr_wav, ph_path, reg_name, fajr_name, relay_out, caf_out = sys.argv[1:9]
PH = json.load(open(ph_path, encoding='utf-8'))
RATE = 44100
os.makedirs(relay_out, exist_ok=True); os.makedirs(caf_out, exist_ok=True)


def load(path):
    x, sr = sf.read(path, dtype='float64', always_2d=True)
    clipped = int(np.sum(np.abs(x) >= 0.999))
    m = x.mean(axis=1)
    if sr != RATE:
        g = gcd(RATE, sr); m = resample_poly(m, RATE // g, sr // g)
    return m, sr, x.shape[1], clipped


def frames_db(x, a, b, win=0.010):
    fr = int(win * RATE); i0 = max(0, int(a * RATE)); i1 = min(len(x), int(b * RATE))
    out = []
    for i in range(i0, max(i0 + 1, i1 - fr), fr):
        seg = x[i:i + fr]
        out.append((20 * np.log10(np.sqrt(np.mean(seg ** 2)) + 1e-9), i / RATE))
    return out


def quietest(x, a, b):
    """The start (s) of the quietest 10 ms frame between a and b: the cut falls in a pause."""
    lv, t = min(frames_db(x, a, b)); return t, lv


def pause_before(x, a, b):
    """The last quiet 10 ms frame (within 6 dB of the window's 10th percentile) between a and b: the end of the pause right before a
    voice that Whisper may time late."""
    fr = frames_db(x, a, b); lo = float(np.percentile([f[0] for f in fr], 10))
    lv, t = [f for f in fr if f[0] <= lo + 6][-1]; return t, lv


def pause_after(x, a, b):
    """The first quiet 10 ms frame (within 6 dB of the window's 10th percentile) between a and b."""
    fr = frames_db(x, a, b); lo = float(np.percentile([f[0] for f in fr], 10))
    lv, t = [f for f in fr if f[0] <= lo + 6][0]; return t, lv


def phrases(name):
    """A Fajr file's whole transcript (verdict pass or borderline), or a regular file's two windows: `head` (its
    opening) and `tail` (its close), with `head_end` the head window's last second."""
    p = PH[name]
    if p['verdict'] == 'reject' and p['kind'] == 'fajr':
        # Whisper drops slow, drawn-out phrases in a whole-file pass: a reading whose heard phrases are all in Bilal's
        # order (a subsequence of it), with the tathwib twice, is kept as «borderline» for the ear, never «pass».
        exp = ['T'] * 4 + ['S1'] * 2 + ['S2'] * 2 + ['HS'] * 2 + ['HF'] * 2 + ['TW'] * 2 + ['T'] * 2 + ['L']
        got = [q['l'] for q in p['phrases']]
        it = iter(exp)
        if all(g in it for g in got) and got.count('TW') == 2:
            p['verdict'] = 'borderline'; p['reasons'] = [f'Whisper heard {len(got)} of 17 phrases, in order: ' + ' '.join(got)]
    assert p['verdict'] in ('pass', 'borderline', 'edges'), (name, p['verdict'], p.get('reasons'))
    return p


def voice_onset(x):
    """The first 50 ms frame above (95th percentile − 15 dB), held 0.3 s: where the voice starts, whether Whisper heard
    the first words or not."""
    fr = int(0.05 * RATE); n = len(x) // fr
    db = 20 * np.log10(np.sqrt(np.mean(x[:n * fr].reshape(n, fr) ** 2, axis=1)) + 1e-9)
    on = db > np.percentile(db, 95) - 15
    run = np.convolve(on.astype(int), np.ones(6, int), 'same') >= 6
    return float(np.where(run)[0][0] * 0.05 - 0.15)


def bounds(x, head, tail, next_s=None, lead=''):
    s0 = head[0]['s']; e1 = tail[-1]['e']
    # With nothing said before the adhan (no announcer heard), the voice's own onset rules: Whisper can miss the first
    # «الله أكبر» pair of a slow opening.
    if not lead.strip(): s0 = min(s0, max(0.0, voice_onset(x)))
    lim = min(len(x) / RATE - 0.02, e1 + 6.0, (next_s - 0.05) if next_s else 1e9)
    assert head[0]['l'] == 'T' and tail[-1]['l'] == 'L', (head[0], tail[-1])
    start, lv_s = pause_before(x, max(0, s0 - 6.0), s0 + 0.5)
    start = max(0.0, start - 0.25)
    # The end: the quietest frame within 6 s after the last word (the echo dies there), never past the next speech.
    # After the echo: the quietest point within the 6 s after the last word (or before the next speech).
    end, lv_e = quietest(x, min(e1 + 0.8, lim - 0.3), lim)
    return start, end, lv_s, lv_e


def cut(x, a, b, fade_out):
    c = x[int(a * RATE):int(b * RATE)].copy()
    fi = int(0.010 * RATE); c[:fi] *= np.linspace(0, 1, fi)
    fo = int(fade_out * RATE); c[-fo:] *= np.linspace(1, 0, fo)
    return c


def finish(c, name, caf=False):
    meter = pyloudnorm.Meter(RATE)
    before = meter.integrated_loudness(c)
    gain = -16.0 - before
    c = c * 10 ** (gain / 20)
    tp = 20 * np.log10(np.max(np.abs(resample_poly(c, 4, 1))))
    fr = int(0.05 * RATE); n = len(c) // fr
    db = 20 * np.log10(np.sqrt(np.mean(c[:n * fr].reshape(n, fr) ** 2, axis=1)) + 1e-12)
    spec = np.abs(np.fft.rfft(c * np.hanning(len(c)))) ** 2
    f = np.fft.rfftfreq(len(c), 1 / RATE); cs = np.cumsum(spec) / np.sum(spec)
    wav = os.path.join(caf_out, f'{name}.wav'); sf.write(wav, c, RATE, subtype='PCM_16')
    m4a = os.path.join(relay_out, f'{name}.m4a')
    subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '128000', wav, m4a], check=True)
    out = {'seconds': round(len(c) / RATE, 2), 'rate': RATE, 'loudness_before_lufs': round(before, 2), 'gain_db': round(gain, 2),
           'lufs': round(meter.integrated_loudness(c), 2), 'true_peak_dbtp': round(float(tp), 2),
           'floor_p10_dbfs': round(float(np.percentile(db, 10)), 1), 'speech_p95_dbfs': round(float(np.percentile(db, 95)), 1),
           'snr_db': round(float(np.percentile(db, 95) - np.percentile(db, 10)), 1),
           'rolloff99_hz': int(f[np.searchsorted(cs, 0.99)]), 'm4a_bytes': os.path.getsize(m4a)}
    if caf:
        cafp = os.path.join(caf_out, f'{name}.caf')
        subprocess.run(['afconvert', '-f', 'caff', '-d', 'ima4', wav, cafp], check=True)
        out['caf_bytes'] = os.path.getsize(cafp)
    return out


res = {'key': key}
for kind, path, name in (('regular', reg_wav, reg_name), ('fajr', fajr_wav, fajr_name)):
    x, sr, ch, clipped = load(path)
    P = phrases(name)
    ph = P.get('phrases') or (P['head'] + P['tail'])
    head = P.get('head') or ph; tail = P.get('tail') or ph
    a, b, la, lb = bounds(x, head, tail, P.get('next_s'), P.get('leading') or P.get('lead_text') or '')
    full = cut(x, a, b, 0.6)
    src_clip = int(np.sum(np.abs(x[int(a * RATE):int(b * RATE)]) >= 0.999))
    res[f'{kind}-full'] = {'source': name, 'source_rate': sr, 'source_channels': ch, 'source_clipped_samples_whole_file': clipped,
                           'cut_s': [round(a, 2), round(b, 2)], 'cut_levels_dbfs': [round(la, 1), round(lb, 1)], **finish(full, f'{kind}-full', caf=True)}
    if kind == 'regular':
        ts = [p for p in head[:6] if p['l'] == 'T']
        nxt = next((p['s'] for p in head if p['l'] != 'T'), P.get('head_end', ts[-1]['e'] + 3.0))
        pick = None
        for k in (4, 2):
            if len(ts) >= k:
                lim = ts[k]['s'] - 0.05 if len(ts) > k else nxt - 0.05
                e, lv = quietest(x, ts[k - 1]['e'] + 0.2, lim)
                if e - a <= 29.5: pick = (k, e, lv); break
        assert pick, 'no opening under 29.5 s'
        k, e, lv = pick
        short = cut(x, a, e, min(0.6, max(0.05, (e - ts[k - 1]['e']) * 0.9)))
        res['regular-short'] = {'takbirs': k, 'cut_s': [round(a, 2), round(e, 2)], 'cut_levels_dbfs': [round(lv, 1)], **finish(short, 'regular-short', caf=True)}
    else:
        tw = [p for p in ph if p['l'] == 'TW']
        i0 = ph.index(tw[0]); prev = ph[i0 - 1]
        after = next(p for p in ph if p['s'] > tw[-1]['e'] and p['l'] != 'TW')
        # The end of the pause before the first tathwib (searched back to the phrase before it), and the start of the
        # pause after the second (before the next phrase).
        s, ls = pause_before(x, prev['e'] + 0.1, tw[0]['s'] + 0.5)
        e, le = pause_after(x, tw[-1]['e'] + 0.2, after['s'] - 0.05)
        s = max(prev['e'] + 0.1, s - 0.25)
        e = min(e + 0.5, after['s'] - 0.1)  # half a second more of the echo's decay, before the next phrase
        short = cut(x, s, e, min(0.6, max(0.05, (e - tw[-1]['e']) * 0.9)))
        res['fajr-wording'] = {'verdict': P['verdict'], 'reasons': P.get('reasons'), 'heard': ' '.join(q['l'] for q in ph)}
        res['fajr-short'] = {'tathwib_heard': len(tw), 'tathwib_s': [[p['s'], p['e']] for p in tw], 'cut_s': [round(s, 2), round(e, 2)], 'cut_levels_dbfs': [round(ls, 1), round(le, 1)], **finish(short, 'fajr-short', caf=True)}
json.dump(res, open(os.path.join(caf_out, 'measure.json'), 'w'), ensure_ascii=False, indent=1)
print(json.dumps(res, ensure_ascii=False))
