"""Record the Italian lines that have no clip yet (see README.md).
usage: python3 record.py lines.json KOKORO_DIR OUT_DIR [WHISPER_DIR]

Voice: Kokoro "Sara" (if_sara), a touch slower than natural for learners. Isolated words are hard for it, so with a
Whisper model at hand every short line gets several takes and the one Whisper understands best is kept.
"""
import difflib, glob, json, os, re, subprocess, sys
import numpy as np, sherpa_onnx

lines, model, out = json.load(open(sys.argv[1])), sys.argv[2], sys.argv[3]
whisper = sys.argv[4] if len(sys.argv) > 4 else None
SARA, SPEED, SHORT, THREADS = 35, 0.85, 16, 2
TAKES = [(0.85, '{}.'), (1.0, '{}.'), (0.92, '{}!'), (0.9, '{}...'), (0.8, '«{}».'), (1.0, '{}, {}.')]

os.makedirs(out, exist_ok=True)
for f in sorted(os.listdir(out)):
    if f.endswith('.mp3') and f[:-4] not in lines: print('no longer used:', f)
todo = {k: v for k, v in lines.items() if not os.path.exists(f'{out}/{k}.mp3')}
print(len(todo), 'to record', flush=True)

tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
    kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(model=f'{model}/model.onnx', voices=f'{model}/voices.bin', tokens=f'{model}/tokens.txt',
        data_dir=f'{model}/espeak-ng-data', dict_dir=f'{model}/dict', lang='it'), num_threads=THREADS)))
ear = None
if whisper:
    part = lambda p: glob.glob(f'{whisper}/*{p}')[0]
    ear = sherpa_onnx.OfflineRecognizer.from_whisper(encoder=part('encoder.int8.onnx'), decoder=part('decoder.int8.onnx'), tokens=part('tokens.txt'),
        language='it', task='transcribe', num_threads=THREADS)
bare = lambda t: re.sub(r'[^a-zàèéìòù0-9 ]', '', t.lower().replace("'", ' ')).strip()

def generate(text, speed):
    a = tts.generate(text, sid=SARA, speed=speed)
    x, sr = np.asarray(a.samples, np.float32), a.sample_rate
    loud = np.flatnonzero(np.abs(x) > 0.012)
    return (x[max(0, loud[0] - sr // 20): loud[-1] + sr // 6], sr) if len(loud) else (x, sr)

def heard(x, sr, text):
    pad = np.zeros(sr // 3, np.float32)
    s = ear.create_stream(); s.accept_waveform(sr, np.concatenate([pad, x, pad])); ear.decode_stream(s)
    return difflib.SequenceMatcher(None, bare(text), bare(s.result.text)).ratio()

weak = []
for i, (k, line) in enumerate(todo.items()):
    text = re.sub(r'\s*…\s*', ', ', line).strip(' ,')
    if ear and len(text) <= SHORT and ',' not in text:
        best = (-1, None, 0)
        for speed, form in TAKES[:5]:
            x, sr = generate(form.replace('{}', text.rstrip('.!?')) if form != '{}.' or text[-1] not in '!?' else text, speed)
            m = heard(x, sr, text)
            if m > best[0]: best = (m, x, sr)
            if m > 0.97: break
        m, x, sr = best
        if m < 0.75: weak.append((round(m, 2), line))
    elif ear and len(text) <= SHORT:
        # word pairs: each word on its own breath
        x, sr = generate(text.replace(',', '.') + '.', SPEED)
    else:
        x, sr = generate(text if text[-1] in '.!?' else text + '.', SPEED)
    x = np.concatenate([np.zeros(sr // 25, np.float32), x * (0.89 / max(1e-6, float(np.abs(x).max())))])
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '32k', f'{out}/{k}.mp3'], input=x.tobytes(), check=True)
    if i % 50 == 0: print(i, line, flush=True)
print('done', *(['worth a listen:'] + weak if weak else []), sep='\n')
