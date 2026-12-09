"""Word clips and the letter sounds from the lesson packs (phonics-kit rule 2026-11-19: content = the lesson pack).

Every word of src/data/words.json (all ten lessons) that a lesson pack has an official recording for replaces the fox's
TTS clip w:<word> — the packs in lesson order, so Lesson 1's words keep FP.K.U1L1's takes (mirror, mitt, mushroom, match
are its own WAV takes); a word the pack only has in a sentence ("cuts" → cut) comes through phonics-kit lessons.py, which
names it after its picture + recording. Each pack's letter sound (phonemes/<x>.mp3: m a s t p n i c f d — the official
음가, user 2026-12-08) replaces s:<x>.
Writes public/voice/w_<word>.mp3, s_<x>.mp3 and their [file, start, gain, dur] in src/data/voice.json — nothing else.
build_voice.py runs this at its end (so a full rebuild keeps the pack's clips); run it alone after a pack update:
  uv run --with numpy python tools/pack_voice.py
Then: uv run python tools/build_mouth_cues.py  (the fox's mouth for the new clips)
"""
import json
import pathlib
import re
import subprocess
import sys
import tempfile

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'voice'
JSON_OUT = ROOT / 'src' / 'data' / 'voice.json'
sys.path.insert(0, str(pathlib.Path.home() / 'Documents/Jini/2026/Phonics/phonics-kit/tools'))
import lessonpack  # noqa: E402
import lessons  # noqa: E402

TB = 'FP.K.U1L1'
SR = 24000
FR = int(SR * .01)
LEAD, TAIL = .10, .25        # as build_voice.py
fname = lambda s: re.sub(r'[^a-z0-9]+', '_', s.lower()).strip('_')


def decode(p):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(p), '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def speech(x, floor_db):
    n = len(x) // FR
    rms = np.sqrt((x[:n * FR].reshape(n, FR) ** 2).mean(1) + 1e-12)
    return rms, np.nonzero(rms > rms.max() * 10 ** (floor_db / 20))[0]


def trim(src, dst, target_db=-18, floor_db=-40):
    """build_voice.py's trim on any input (the pack's WAVs too): MP3 mono 24 kHz cut 0.25 s after the speech"""
    _, act = speech(decode(src), floor_db)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(src), '-t', f'{(act[-1] + 1) * FR / SR + TAIL:.3f}', '-ac', '1',
                    '-ar', str(SR), '-c:a', 'libmp3lame', '-b:a', '64k', '-map_metadata', '-1', '-id3v2_version', '0',
                    '-write_xing', '0', str(dst)], check=True)
    y = decode(dst)
    rms, act = speech(y, floor_db)
    voiced = rms[act[0]:act[-1] + 1]
    loud = np.sqrt((voiced[voiced > voiced.max() * .1] ** 2).mean())
    g = min(10 ** (target_db / 20) / loud, 10 ** (-1 / 20) / np.abs(y).max())
    start = max(0., act[0] * FR / SR - LEAD)
    return [round(start, 3), round(float(g), 3), round(len(y) / SR - start, 3)]


def all_words():
    """every block word of the ten lessons (words.json: Lesson 1 = `words`, Lessons 2-10 in `lessons`)"""
    wd = json.loads((ROOT / 'src/data/words.json').read_text())
    return list(dict.fromkeys(w['w'] for w in wd['words'] + [w for L in wd.get('lessons', []) for w in L.get('words', [])]))


def sources():
    """word → (tb_id, official recording), the packs in lesson order (L1 first); and the packs' letter sounds"""
    by, sounds, packs = {}, [], []
    for n in lessons.ALL:
        L = lessons.lesson(n)
        pk = lessonpack.load(L['pack'])
        packs.append(pk)
        for e in pk['words'].values():
            if e['audio_src'] == 'pack':
                by.setdefault(e['w'].lower(), (pk['tb_id'], e['audio']))
        for e in L['targets'] + L['others']:     # cut ← "cuts" (lessons.py names it after its files)
            by.setdefault(e['w'].lower(), (pk['tb_id'], e['audio']))
        if pk['sound'] and pk['sound']['audio']:
            sounds.append((pk['tb_id'], pk['sound']['text'], pk['sound']['audio']))
    # words no lesson pack has, with an approved Constella recording of their own (user 2026-12-09: "콘스텔라에 있으면 그거 써"):
    # fetched from Constella's public asset path into design/constella/ (rug = 'p-NOUN_rug_pronunciation.mp3', e-poly 10-29)
    for f in sorted((ROOT / 'design/constella').glob('*.mp3')):
        by.setdefault(f.stem.lower(), ('constella', str(f)))
    return by, sounds, packs


def apply(log=print):
    by, sounds, packs = sources()
    voice = json.loads(JSON_OUT.read_text(encoding='utf-8'))
    clips, done = voice['clips'], {}
    for w in all_words():
        if w not in by:
            continue
        tb, audio = by[w]
        dst = OUT / f'w_{fname(w)}.mp3'
        clips[f'w:{w}'] = [dst.name, *trim(audio, dst)]
        done.setdefault(tb, []).append(w)
    for tb, x, audio in sounds:
        clips[f's:{x}'] = [f's_{x}.mp3', *trim(audio, OUT / f's_{x}.mp3')]
    pk = packs[0]
    voice['pack'] = {'tb_id': pk['tb_id'], 'resource_version': pk['resource_version'], 'words': done.get(TB, []), 'sounds': [pk['sound']['text']]}
    voice['packs'] = [{'tb_id': p['tb_id'], 'resource_version': p['resource_version'], 'words': done.get(p['tb_id'], []),
                       'sound': p['sound']['text']} for p in packs]
    JSON_OUT.write_text(json.dumps(voice, indent=0, ensure_ascii=False), encoding='utf-8')
    log(f"pack audio: {sum(len(v) for v in done.values())} words ({', '.join(f'{k} {len(v)}' for k, v in done.items())}) + "
        f"/{'/ /'.join(x for _, x, _ in sounds)}/")
    return done


if __name__ == '__main__':
    apply()
