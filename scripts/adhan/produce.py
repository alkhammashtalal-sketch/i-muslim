# The accepted adhan recordings made into the app's files (add-on 0072-add163 §٣.4), the way the Doha files were made
# (licenses/adhan-doha.md): cut to the words of the adhan, level-matched by one linear gain (no limiter, compressor or
# noise reduction), a 50 ms fade in and a 1 s fade out; then, by macOS's afconvert:
#   <id>-full.m4a    AAC 128 kb/s: inside the app, and the Android adhan service;
#   <id>-alarm.caf   IMA4 22.05 kHz mono: the iPhone's AlarmKit alarm (UNNotificationSound's formats; under 300 s);
#   <id>-short.caf   IMA4 44.1 kHz mono, the opening's four «الله أكبر», under 30 s: the iPhone notification;
#   <id>-short.m4a   the same clip in AAC: the Android notification channel.
#   <venv>/bin/python -I scripts/adhan/produce.py <cuts.json> <wav dir> <out dir>
# cuts.json: {"<name>": {"start": s, "end": s, "short_end": s, "target_rms_db": dB}}; <wav dir>/<name>.44k.wav is the
# original decoded to 44.1 kHz mono 16-bit (afconvert -f WAVE -d LEI16@44100 -c 1). Prints each file's measures.
import json
import os
import subprocess
import sys
import wave

import numpy as np

cuts_path, wav_dir, out_dir = sys.argv[1:4]
cuts = json.load(open(cuts_path, encoding='utf-8'))
os.makedirs(out_dir, exist_ok=True)


def read(path):
    with wave.open(path, 'rb') as w:
        assert w.getnchannels() == 1 and w.getsampwidth() == 2, path
        rate = w.getframerate()
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64) / 32768.0
    return x, rate


def write(path, x, rate):
    y = np.clip(np.round(x * 32767.0), -32768, 32767).astype(np.int16)
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(y.tobytes())


def voiced_rms_db(x, rate):
    hop = rate // 20
    frames = x[: len(x) // hop * hop].reshape(-1, hop)
    rms = np.sqrt((frames ** 2).mean(axis=1)) + 1e-12
    db = 20 * np.log10(rms)
    top = np.percentile(db, 95)
    v = rms[db > top - 28]
    return 20 * np.log10(np.sqrt((v ** 2).mean()))


def shape(x, rate, fade_out=1.0):
    y = x.copy()
    n_in = int(0.05 * rate)
    n_out = min(len(y), int(fade_out * rate))
    y[:n_in] *= np.linspace(0, 1, n_in)
    y[-n_out:] *= np.linspace(1, 0, n_out)
    return y


def conv(src, dst, args):
    subprocess.run(['afconvert', *args, src, dst], check=True)


report = {}
for name, c in cuts.items():
    x, rate = read(os.path.join(wav_dir, f'{name}.44k.wav'))
    a, b = int(c['start'] * rate), int(min(c['end'], len(x) / rate) * rate)
    full = x[a:b]
    gain_db = c['target_rms_db'] - voiced_rms_db(full, rate)
    peak = np.abs(full).max()
    # One linear gain, never past full scale (lowered instead).
    gain_db = min(gain_db, 20 * np.log10(0.98 / peak))
    g = 10 ** (gain_db / 20)
    full = shape(full * g, rate)
    tmp_full = os.path.join(out_dir, f'{name}-full.wav')
    write(tmp_full, full, rate)
    conv(tmp_full, os.path.join(out_dir, f'{name}-full.m4a'), ['-f', 'm4af', '-d', 'aac', '-b', '128000'])
    conv(tmp_full, os.path.join(out_dir, f'{name}-alarm.caf'), ['-f', 'caff', '-d', 'ima4@22050', '-c', '1'])
    out = {'gain_db': round(gain_db, 2), 'full_seconds': round(len(full) / rate, 3)}
    if c.get('short_end'):
        s = shape(x[a:int(c['short_end'] * rate)] * g, rate)
        assert len(s) / rate < 30, (name, len(s) / rate)
        tmp_s = os.path.join(out_dir, f'{name}-short.wav')
        write(tmp_s, s, rate)
        conv(tmp_s, os.path.join(out_dir, f'{name}-short.caf'), ['-f', 'caff', '-d', 'ima4', '-c', '1'])
        conv(tmp_s, os.path.join(out_dir, f'{name}-short.m4a'), ['-f', 'm4af', '-d', 'aac', '-b', '128000'])
        out['short_seconds'] = round(len(s) / rate, 3)
        os.remove(tmp_s)
    os.remove(tmp_full)
    report[name] = out
    print(name, out, flush=True)
json.dump(report, open(os.path.join(out_dir, 'produce-report.json'), 'w'), indent=1)
