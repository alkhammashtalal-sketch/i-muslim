# add275: each clip read back by Whisper (large-v3-turbo, Arabic, temperature 0, no prompt, no conditioning, word
# timestamps): whole, and in two halves split in the pause between the two tathwibs (Whisper drops a sentence after a
# long pause). The CAF that ships is decoded by afconvert to 16 kHz mono first.
import json, os, subprocess, sys, struct, hashlib
import numpy as np, torch, whisper
d = sys.argv[1]; keys = sys.argv[2:]
torch.set_num_threads(8)
model = whisper.load_model('large-v3-turbo')
def load(p):
    b = open(p, 'rb').read(); i = 12; data = None
    while i + 8 <= len(b):
        cid, n = b[i:i + 4], struct.unpack('<I', b[i + 4:i + 8])[0]
        if cid == b'data': data = b[i + 8:i + 8 + n]
        i += 8 + n + (n & 1)
    return np.frombuffer(data, dtype='<i2').astype(np.float32) / 32768.0
def run(a, off=0.0):
    r = model.transcribe(a, language='ar', temperature=0.0, condition_on_previous_text=False, word_timestamps=True, fp16=False)
    return [{'w': w['word'].strip(), 'start': round(w['start'] + off, 2), 'end': round(w['end'] + off, 2)} for s in r['segments'] for w in s.get('words', [])]
res = {}
for k in keys:
    caf = os.path.join(d, f'{k}.caf'); w16 = os.path.join(d, f'{k}.clip16.wav')
    subprocess.run(['afconvert', '-f', 'WAVE', '-d', 'LEI16@16000', '-c', '1', caf, w16], check=True)
    a = load(w16)
    whole = run(a)
    # the split: the quietest 100 ms in the middle third
    H = 1600; n = len(a) // H
    env = [float(np.sqrt(np.mean(a[j * H:(j + 1) * H] ** 2))) for j in range(n)]
    j = min(range(n // 3, 2 * n // 3), key=lambda j: env[j]); cut = j * H
    halves = run(a[:cut]) + run(a[cut:], cut / 16000)
    res[k] = {'caf_sha256': hashlib.sha256(open(caf, 'rb').read()).hexdigest(), 'seconds': round(len(a) / 16000, 2), 'split_s': round(cut / 16000, 2), 'whole': whole, 'halves': halves, 'text': ' '.join(x['w'] for x in whole), 'halves_text': ' '.join(x['w'] for x in halves)}
    print(k, res[k]['seconds'], '| whole:', res[k]['text'], '| halves:', res[k]['halves_text'], flush=True)
json.dump(res, open(os.path.join(d, 'tx.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
