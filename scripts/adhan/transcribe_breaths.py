# The second pass of the wording check (add-on 0072-add163 §٣.5): each voiced stretch between the muezzin's breaths
# (scripts/adhan/pauses.py) written down by Whisper on its own, so a long-drawn pair of «الله أكبر» is heard as the pair
# it is, not folded into one or doubled by the model running over the whole file.
#   <venv>/bin/python -I scripts/adhan/transcribe_breaths.py <model> <pauses.json> <wav dir> <out dir> [name …]
# Same settings as transcribe.py (Arabic, temperature 0, no prompt). Out: <name>.breaths.json with the stretches and the
# words, their times shifted back to the file's own clock.
import json
import os
import sys
import wave

import numpy as np
import whisper

model_name, pauses_path, wav_dir, out_dir, *names = sys.argv[1:]
pauses = json.load(open(pauses_path, encoding='utf-8'))
model = whisper.load_model(model_name)
os.makedirs(out_dir, exist_ok=True)
for name in names or sorted(pauses):
    with wave.open(os.path.join(wav_dir, f'{name}.16k.wav'), 'rb') as w:
        audio = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    rows = []
    words = []
    for s in pauses[name]['stretches']:
        a = max(0, int((s['start'] - 0.3) * 16000))
        b = min(len(audio), int((s['end'] + 0.3) * 16000))
        r = model.transcribe(audio[a:b], language='ar', task='transcribe', temperature=0.0, condition_on_previous_text=False, word_timestamps=True, fp16=False)
        text = r['text'].strip()
        rows.append({'start': s['start'], 'end': s['end'], 'text': text})
        for seg in r['segments']:
            for x in seg.get('words', []):
                words.append({'w': x['word'].strip(), 'start': round(a / 16000 + x['start'], 2), 'end': round(a / 16000 + x['end'], 2)})
    out = {'file': name, 'model': f'openai-whisper {model_name}, one stretch at a time', 'stretches': rows, 'text': ' | '.join(r['text'] for r in rows), 'words': words}
    with open(os.path.join(out_dir, f'{name}.breaths.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print(name, out['text'][:300], flush=True)
