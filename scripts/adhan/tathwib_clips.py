# add275, second pass: the cut placed by the sound itself. Whisper's word times run late on the long, sung «الصلاة»
# (afifi's starts 4.3 s before Whisper's 181.86), so the clip starts at the end of the last pause (0.3 s or more under
# -40 dBFS, 50 ms frames) before Whisper's first «الصلاة», and ends at the first such pause after its last «النوم»
# (the echo let die first), with 0.15 s of the pause kept before and 0.25 s after; 30 ms fade in, 300 ms fade out;
# one linear gain to -16 LUFS, true peak under -1 dBTP. CAF IMA4 44.1 kHz mono and M4A AAC 128 kb/s.
import json, os, subprocess, sys, hashlib
import numpy as np, soundfile as sf, pyloudnorm
from scipy.signal import resample_poly
d = sys.argv[1]
cuts = json.load(open(os.path.join(d, 'cuts.json'), encoding='utf-8'))
R = 44100; H = int(0.05 * R); TH = -40.0; RUN = 6
out = {}
for key, v in cuts.items():
    x, rate = sf.read(os.path.join(d, f'{key}.full.44k.wav'), dtype='float64'); assert rate == R
    env = np.array([20 * np.log10(max(np.sqrt(np.mean(x[i:i + H] ** 2)), 1e-9)) for i in range(0, len(x) - H, H)])
    t = lambda j: j * H / R
    w0 = v['whisper_words'][0][1] if v['whisper_words'] else v['word_start']
    sal = [w for w in v['whisper_words'] if 'صلا' in w[0]]
    nawm = [w for w in v['whisper_words'] if 'نوم' in w[0]]
    w0, w1 = sal[0][1], nawm[-1][2]
    j = int(w0 * R / H)
    while j > RUN and not all(env[j - RUN:j] < TH): j -= 1
    onset = t(j)
    k = int((w1 - 0.5) * R / H)
    while k < len(env) - RUN and not all(env[k:k + RUN] < TH): k += 1
    offset = t(k)
    s0, e0 = max(0, onset - 0.15), offset + 0.25
    clip = x[int(s0 * R):int(e0 * R)].copy()
    fi, fo = int(0.03 * R), int(0.30 * R)
    clip[:fi] *= np.linspace(0, 1, fi); clip[-fo:] *= np.linspace(1, 0, fo)
    m = pyloudnorm.Meter(R); gain = -16.0 - m.integrated_loudness(clip); clip *= 10 ** (gain / 20)
    tp = 20 * np.log10(np.max(np.abs(resample_poly(clip, 4, 1))))
    if tp > -1.0:
        clip *= 10 ** ((-1.1 - tp) / 20); tp = 20 * np.log10(np.max(np.abs(resample_poly(clip, 4, 1))))
    w = os.path.join(d, f'{key}.clip.wav'); sf.write(w, clip, R, subtype='PCM_16')
    caf = os.path.join(d, f'{key}.caf'); m4a = os.path.join(d, f'{key}.m4a')
    for f in (caf, m4a):
        if os.path.exists(f): os.remove(f)
    subprocess.run(['afconvert', '-f', 'caff', '-d', 'ima4@44100', '-c', '1', w, caf], check=True)
    subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '128000', w, m4a], check=True)
    out[key] = {**{k2: v[k2] for k2 in ('source', 'whisper_words')}, 'sound_onset': round(onset, 2), 'sound_offset': round(offset, 2), 'cut_s': [round(s0, 3), round(e0, 3)], 'seconds': round(len(clip) / R, 3), 'gain_db': round(gain, 2), 'true_peak_dbtp': round(tp, 2), 'caf_sha256': hashlib.sha256(open(caf, 'rb').read()).hexdigest(), 'caf_bytes': os.path.getsize(caf), 'm4a_sha256': hashlib.sha256(open(m4a, 'rb').read()).hexdigest(), 'm4a_bytes': os.path.getsize(m4a)}
    print(key, out[key]['cut_s'], out[key]['seconds'], out[key]['caf_sha256'][:12])
json.dump(out, open(os.path.join(d, 'cuts2.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
