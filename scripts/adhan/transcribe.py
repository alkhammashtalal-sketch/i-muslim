# The adhan recordings written down by Whisper on this Mac (add-on 0072-add163 §٣.5), for scripts/adhan/wording.ts.
# openai-whisper (MIT, https://github.com/openai/whisper) in a venv outside the repository:
#   python3 -m venv <venv> && <venv>/bin/pip install "numpy<2" openai-whisper
#   <venv>/bin/python -I scripts/adhan/transcribe.py <model> <out dir> <file.16k.wav> …
# Each input is 16 kHz mono 16-bit WAV (afconvert -f WAVE -d LEI16@16000 -c 1), read here with the standard library, so
# Whisper needs no ffmpeg. No prompt is given (a prompt with the adhan's words would lead the model to write them):
# Arabic, temperature 0, no conditioning on the previous text, word timestamps (for the cuts).
import json
import os
import sys
import wave

import numpy as np
import whisper

model_name, out_dir, *files = sys.argv[1:]
model = whisper.load_model(model_name)
os.makedirs(out_dir, exist_ok=True)
for path in files:
    with wave.open(path, 'rb') as w:
        assert w.getframerate() == 16000 and w.getnchannels() == 1 and w.getsampwidth() == 2, path
        audio = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    r = model.transcribe(audio, language='ar', task='transcribe', temperature=0.0, condition_on_previous_text=False, word_timestamps=True, fp16=False)
    name = os.path.basename(path).replace('.16k.wav', '')
    out = {
        'file': name,
        'model': f'openai-whisper {model_name}',
        'seconds': round(len(audio) / 16000, 2),
        'text': r['text'].strip(),
        'segments': [{'start': round(s['start'], 2), 'end': round(s['end'], 2), 'text': s['text'].strip()} for s in r['segments']],
        'words': [{'w': x['word'].strip(), 'start': round(x['start'], 2), 'end': round(x['end'], 2)} for s in r['segments'] for x in s.get('words', [])],
    }
    with open(os.path.join(out_dir, f'{name}.json'), 'w', encoding='utf-8') as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print(name, out['text'][:200], flush=True)
