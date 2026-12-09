"""Picture cards for the m-words — since 2026-12-08 every lesson's sound words (Lessons 1-10, words.json `lessons`): the
lesson packs' pictures (= the representative images) where a pack has the word, else the official FPR K images imported
for Phonics Island (phonics-island-3d/public/cards2/) — see fit_cards.py. Only the cards new in this run are fitted (the
ones already here stay as they are; fit_cards.py alone re-fits them all).
usage: /Users/jini/.hermes/bin/uv run --with pillow --with numpy python tools/import_cards.py
→ public/cards/<word>.webp + src/data/cards.json (the words that have a card; the game shows a card only for those)
  and prints which m-words still have no picture. To add one: save it as public/cards/<word>.webp (square, transparent
  or white background) and re-run this script.
"""
import json
import pathlib
import shutil

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
PI = pathlib.Path.home() / 'Documents/Jini/2026/Phonics/Phonics_island/phonics-island-3d/public'
OUT = ROOT / 'public' / 'cards'
OUT.mkdir(parents=True, exist_ok=True)

from fit_cards import source as fit_source  # noqa: E402

wd = json.loads((ROOT / 'src/data/words.json').read_text())
words = list(dict.fromkeys(w['w'] for w in wd['words'] + [w for L in wd.get('lessons', []) for w in L.get('words', [])] if w['m']))
have, missing, new = [], [], []
for w in words:
    src = PI / 'cards2' / f'{w}.webp'
    dst = OUT / f'{w}.webp'
    if dst.exists():
        have.append(w)                      # already here (imported before, or added by hand)
    elif src.exists() or fit_source(w).exists():
        new.append(w)
        if src.exists():
            shutil.copyfile(src, dst)
        else:                               # pack only: a placeholder that fit_all replaces from the pack picture
            Image.open(fit_source(w)).convert('RGBA').resize((512, 532)).save(dst, 'WEBP')
        have.append(w)
    else:
        missing.append(w)
sizes = {w: Image.open(OUT / f'{w}.webp').size for w in have}
(ROOT / 'src/data/cards.json').write_text(json.dumps(sorted(have)) + '\n')
print(f'{len(have)} cards → {OUT}')
print('sizes', sorted(set(sizes.values())))
print('no picture yet:', ', '.join(missing) or '-')
# every card fitted alike in the card's picture box (tools/fit_cards.py: cut to its outline, as big as the box allows,
# capped at one common visual size)
from fit_cards import fit_all  # noqa: E402

fit_all(only=set(new))
