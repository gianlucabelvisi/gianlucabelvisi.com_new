# Avanti's Italian voice

Every line the game reads aloud is an mp3 in `public/avanti/voce/`, named by a hash of its words (`lib/avanti/voice.ts`).
After adding or changing Italian text, from `new_blog/`:

1. `node scripts/avanti-voice/lines.mjs` lists every line (into `lines.json`, not committed) and says which have no clip.
2. Get the voice once, from the sherpa-onnx releases on GitHub: `tts-models/kokoro-multi-lang-v1_0.tar.bz2`, and
   `asr-models/sherpa-onnx-whisper-small.tar.bz2` (optional: picks the clearest take of very short lines).
3. `pip install sherpa-onnx==1.12.26 numpy` (newer versions have dropped the Italian phonetics) and install ffmpeg.
4. `python3 scripts/avanti-voice/record.py scripts/avanti-voice/lines.json <kokoro folder> public/avanti/voce <whisper folder>`

Only missing clips are recorded; clips no longer used are listed so they can be deleted. A line without a clip still
works: the game falls back to the device's own Italian voice, and says so if there isn't one.

Voice: "Sara" (`if_sara`) from Kokoro-82M, Apache-2.0.
