"""Expected phonemes for the phonics-api read check -> src/data/phonemes.json {word: [ARPABET]}.
Every block word of src/data/words.json (all ten lessons) and every rival / one-word alt (the same word with another first
sound — or, in the short-vowel lessons, another vowel), from the company phonics-api's own G2P (phonics-kit/tools/papi.py
g2p, cached in phonics-kit/cache/ph/g2p.json). Re-run after tools/build_words.py.
The server takes two calls at a time for every game being built: the words go in small batches, one after another, and a
busy server (503 / an error) gets a pause and another try.
usage: python3 tools/build_phonemes.py      (key: ~/.config/phonics-api/key — never printed)
"""
import json, pathlib, sys, time

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(pathlib.Path.home() / 'Documents/Jini/2026/Phonics/phonics-kit/tools'))
import papi  # noqa: E402

wd = json.loads((ROOT / 'src/data/words.json').read_text())
words = wd['words'] + [w for L in wd.get('lessons', []) for w in L.get('words', [])]
need = []
for w in words:
    need += [w['w'], *w.get('rivals', []), *[a for a in w.get('alts', []) if ' ' not in a]]
need = list(dict.fromkeys(need))
table = {}
for i in range(0, len(need), 8):
    part = need[i:i + 8]
    for attempt in range(6):
        try:
            table.update(papi.g2p(part))
            break
        except Exception as e:  # busy (503) or a dropped call: wait, try again
            if attempt == 5:
                raise
            print(f'  g2p busy ({str(e)[:60]}): retry in {5 + 5 * attempt} s', flush=True)
            time.sleep(5 + 5 * attempt)
(ROOT / 'src/data/phonemes.json').write_text(json.dumps(dict(sorted(table.items())), separators=(',', ':')) + '\n')
print(f'{len(table)} words -> src/data/phonemes.json')
