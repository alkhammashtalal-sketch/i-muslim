# The segment-by-segment wording check (add-ons 0072-add175 §١, 0072-add176 §٢): each sentence of a recording, as
# scripts/adhan/segment.py cut it at its pauses, written down by Whisper on its own, twice: at temperature 0 and at
# temperature 0.4 (a sampled second reading, seeded, so a sentence passes only when two different decodings agree).
#   <venv>/bin/python -I scripts/adhan/transcribe_segments.py <model> <segments.json> <wav dir> <out dir> [name …]
# Same settings otherwise as transcribe.py: Arabic, no prompt, no conditioning on earlier text, 0.3 s of margin on
# each side of a segment. Out: <out dir>/<name>.segments.json; a file already written is kept (the run resumes).
import json
import os
import sys
import wave

import numpy as np
import torch
import whisper

model_name, seg_path, wav_dir, out_dir, *names = sys.argv[1:]
torch.set_num_threads(int(os.environ.get('WHISPER_THREADS', '6')))
segs = json.load(open(seg_path, encoding='utf-8'))
model = whisper.load_model(model_name)
os.makedirs(out_dir, exist_ok=True)
TEMPS = (0.0, 0.4)
for name in names or sorted(segs):
    dst = os.path.join(out_dir, f'{name}.segments.json')
    if os.path.exists(dst):
        continue
    with wave.open(os.path.join(wav_dir, f'{name}.16k.wav'), 'rb') as w:
        assert w.getframerate() == 16000 and w.getnchannels() == 1 and w.getsampwidth() == 2, name
        audio = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    rows = []
    for i, s in enumerate(segs[name]):
        a = max(0, int((s['start'] - 0.3) * 16000))
        b = min(len(audio), int((s['end'] + 0.3) * 16000))
        texts = []
        for t in TEMPS:
            torch.manual_seed(i)
            r = model.transcribe(audio[a:b], language='ar', task='transcribe', temperature=t, condition_on_previous_text=False, fp16=False)
            texts.append(r['text'].strip())
        rows.append({'start': s['start'], 'end': s['end'], 't0': texts[0], 't04': texts[1]})
        print(name, i + 1, s['start'], s['end'], '|', texts[0], '|', texts[1], flush=True)
    out = {'file': name, 'model': f'openai-whisper {model_name}', 'temperatures': list(TEMPS), 'segments': rows}
    with open(dst, 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
