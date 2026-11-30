# The Fajr clip with «الصلاة خير من النوم» (add-on 0072-add267 §1): the Fajr notification's sound, under Apple's 30 s.
#
# Why: the clip of 1.1–1.3.1 (adhan-fajr-short) was byte for byte the regular opening, the four «الله أكبر» (add21 §4,
# because the tathwib starts at 118 s and the opening must end before 30 s), so at Fajr the phone rang an opening no
# different from any other prayer's (Talal, 30 Nov 22:12: «تكبير زيه زي أي أذان ثاني وبس»).
# What: one continuous stretch of the approved Fajr recording itself (web/public/sounds/adhan-full-fajr.m4a, whose
# 117.5–162.13 s is the Doha Fajr file in its place, relay/w1/0072-alerts/adhan/README.md §6): from the silence after
# the second «حي على الفلاح» to the silence after the second «الصلاة خير من النوم». Nothing spliced, nothing moved,
# no tempo or pitch change (add176 §٢): a cut, a 10 ms fade in, a fade out inside the echo, one linear gain to
# −16 LUFS (as every adhan file of the app), true peak under −1 dBTP. Then macOS afconvert:
#   CAF IMA4 44.1 kHz mono (the iPhone notification, carried in the bundle), M4A AAC 128 kb/s (Android's channel).
#   <venv with numpy, soundfile, pyloudnorm, scipy>/bin/python -I scripts/adhan/fajr_clip.py <full-fajr.m4a> <out dir>
import json
import os
import subprocess
import sys

import numpy as np
import pyloudnorm
import soundfile as sf
from scipy.signal import resample_poly

src, out_dir = sys.argv[1:3]
os.makedirs(out_dir, exist_ok=True)
wav = os.path.join(out_dir, 'fajr-full.44k.wav')
subprocess.run(['afconvert', '-f', 'WAVE', '-d', 'LEI16@44100', '-c', '1', src, wav], check=True)
x, rate = sf.read(wav, dtype='float64')
assert rate == 44100 and x.ndim == 1

FRAME = int(0.010 * rate)


def quietest(a, b):
    """The start (s) of the quietest 10 ms frame between a and b seconds: the cut falls in the pause between phrases."""
    i0, i1 = int(a * rate), int(b * rate)
    frames = [(float(np.sqrt(np.mean(x[i:i + FRAME] ** 2))), i) for i in range(i0, i1 - FRAME, FRAME)]
    level, i = min(frames)
    return i / rate, 20 * np.log10(max(level, 1e-9))


# The pauses, from the Whisper segments of this file (worker/test/fixtures/adhan-segments/doha-fajr.segments.json):
# «حي على الفلاح» ends 116.96, the first «الصلاة خير من النوم» starts 117.88; the second ends 140.26, «الله أكبر» 141.30.
start, start_db = quietest(116.96, 117.85)
end, end_db = quietest(140.30, 141.25)
clip = x[int(start * rate):int(end * rate)].copy()
fin = int(0.010 * rate)
clip[:fin] *= np.linspace(0, 1, fin)
fout = int(min(0.6, (end - 140.26) * 0.9) * rate)
clip[-fout:] *= np.linspace(1, 0, fout)

meter = pyloudnorm.Meter(rate)
before = meter.integrated_loudness(clip)
gain_db = -16.0 - before
clip *= 10 ** (gain_db / 20)
over = resample_poly(clip, 4, 1)
true_peak = 20 * np.log10(np.max(np.abs(over)))
assert true_peak < -1.0, true_peak
loud = meter.integrated_loudness(clip)

name = 'adhan-fajr-short'
clip_wav = os.path.join(out_dir, f'{name}.44k.wav')
sf.write(clip_wav, clip, rate, subtype='PCM_16')
caf = os.path.join(out_dir, f'{name}.caf')
m4a = os.path.join(out_dir, f'{name}.m4a')
subprocess.run(['afconvert', '-f', 'caff', '-d', 'ima4', clip_wav, caf], check=True)
subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '128000', clip_wav, m4a], check=True)
print(json.dumps({
    'source': src, 'start_s': round(start, 3), 'end_s': round(end, 3), 'cut_levels_dbfs': [round(start_db, 1), round(end_db, 1)],
    'seconds': round(len(clip) / rate, 3), 'loudness_before_lufs': round(before, 2), 'gain_db': round(gain_db, 2),
    'loudness_lufs': round(loud, 2), 'true_peak_dbtp': round(true_peak, 2), 'fade_out_s': round(fout / rate, 3),
    'files': {os.path.basename(f): os.path.getsize(f) for f in (caf, m4a)},
}, ensure_ascii=False, indent=1))
