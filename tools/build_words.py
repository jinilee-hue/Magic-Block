"""Build src/data/words.json — Lesson 1's 44 Jenga block words: the lesson pack FP.K.U1L1 m-words (18) + 26 words with no m;
and Lessons 2-10 from the Constella lesson packs (below, "Lessons 2-10").

Source: SAD·FPR 단어 연구 자료집 v1.0 → ~/dev/sadfpr-studio/data/b2_book_FPRK.json (words: lemma → printed/picture pages;
rows: lemma → page + lesson; lu: lesson → unit; cards: picture-card pages).
- Unit 1 = a word on a page of lessons 1-5, or on the Unit 1 picture cards (p387, \"Lesson 1-5\") — user: \"지금 나오는 m
  단어가 FPR K Unit1에 나오는 단어로 구성된건지 확인해줘\" → only Unit 1.
- M: the lesson pack FP.K.U1L1's m-words, all 18 (2026-11-22, user: "레슨팩 써서 단어구성하고 나머지 단어들은 m 단어 섞지마").
  mice is a pack word the FPR K ledger lacks; mitten, my, mailbox (Unit 1, not in the pack) are no longer blocks.
- OTHER: 26 words with NO m anywhere: the lesson pack's own 9 non-m words (lid egg doll heart gate fox gift kite ten,
  user 2026-11-22) + 17 Unit 1 words — 15 rhyme with an m-word (pan/man, cap/map, cat/mat …) so a child has to look at
  the FIRST letter, not the word shape — and sun, dog.

Run: python3 tools/build_words.py   (prints the table; writes src/data/words.json)
Only words, Korean glosses and page numbers are written — no textbook sentences (internal material).
"""
import json
import os
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = pathlib.Path(os.path.expanduser('~/dev/sadfpr-studio/data/b2_book_FPRK.json'))
B = json.loads(SRC.read_text(encoding='utf-8'))
W, GM, LP = B['words'], B['gm'], B['lp']
LU = {int(k): v for k, v in B['lu'].items()}
UNIT1_ROWS = {r['lemma'] for r in B['rows'] if r.get('lesson') and LU.get(r['lesson']) == 1}
UNIT1_CARDS = set(B['cards']['387']['cards'])            # "Picture Cards p387 (Lesson 1 … Lesson 5)"


def in_unit1(lemma):
    return lemma in UNIT1_ROWS or lemma in UNIT1_CARDS


# 2026-11-22 (user: "masic black은 레슨팩 써서 단어구성하고 나머지 단어들은 m 단어 섞지마. 그리고 나머지는 알파벳 단어 다른걸로
# 채우면 되잖아"): the m-words are EXACTLY the lesson pack FP.K.U1L1's 18 (phonics-kit rule: content = the lesson pack) —
# mice comes in (a pack word, not in the FPR K ledger), mitten / my / mailbox go out (Unit 1 words the pack doesn't have)
M_WORDS = ['mail', 'man', 'map', 'mask', 'mat', 'match', 'meat', 'mice', 'milk', 'mirror', 'mitt', 'monkey', 'moon', 'mop',
           'mouse', 'mouth', 'mug', 'mushroom']
PACK_ONLY = {'mice': ['쥐(여러 마리)', 'noun']}   # pack words missing from the FPR K ledger: gloss + part of speech
LEMMA = {}                                       # block text → lemma in the ledger (none differ in Unit 1)
EXCLUDED = {'mitten': 'not in the lesson pack', 'my': 'not in the lesson pack', 'mailbox': 'not in the lesson pack'}
# the lesson pack's own words that have no m (user 2026-11-22: "응 바꿔줘" — the pack's 9 first, the rest from other letters);
# pictures + audio in the pack. gift and kite are on later book pages, not Unit 1 — fine: they are FP.K.U1L1 pack words.
PACK_OTHER = ['lid', 'egg', 'doll', 'heart', 'gate', 'fox', 'gift', 'kite', 'ten']
OTHER = [  # rhyme partner in the comment
    'pan', 'van', 'fan',   # man
    'cap', 'tap',          # map
    'cat', 'hat', 'bat',   # mat
    'hop', 'pop',          # mop
    'rug',                 # mug
    'tail',                # mail
    'turkey',              # monkey
    'spoon',               # moon
    'sit',                 # mitt
    *PACK_OTHER,           # the lesson pack's non-m words
    'sun', 'dog',          # everyday picture words
]
# read-aloud check (src/core/sttCheck.ts): other spellings the recogniser may write for the same word, and the same
# word with another first sound — common words only (the check asks: does it start with m, or with one of these?)
ALTS = {'mail': ['male'], 'meat': ['meet'], 'maze': ['maize'], 'mom': ['mum'], 'mailbox': ['mail box']}
RIVALS = {
    'mice': ['dice', 'rice', 'nice', 'lice'],
    'mad': ['bad', 'dad', 'had', 'pad', 'sad', 'lad', 'fad'], 'mail': ['bail', 'fail', 'jail', 'nail', 'pail', 'rail', 'sail', 'tail', 'hail'],
    'mailbox': [], 'make': ['bake', 'cake', 'fake', 'lake', 'rake', 'take', 'wake'], 'man': ['ban', 'can', 'fan', 'pan', 'ran', 'tan', 'van'],
    'map': ['cap', 'gap', 'lap', 'nap', 'rap', 'tap', 'zap'], 'mask': ['task', 'bask', 'cask'], 'mat': ['bat', 'cat', 'fat', 'hat', 'pat', 'rat', 'sat'],
    'match': ['batch', 'catch', 'hatch', 'latch', 'patch', 'watch'], 'maze': ['daze', 'gaze', 'haze'], 'meat': ['beat', 'feet', 'heat', 'neat', 'seat'],
    'met': ['bet', 'get', 'jet', 'let', 'net', 'pet', 'set', 'wet', 'yet'], 'mess': ['less', 'yes', 'guess'], 'milk': ['silk'],
    'mirror': [], 'mitt': ['bit', 'fit', 'hit', 'kit', 'lit', 'pit', 'sit'], 'mitten': ['kitten', 'bitten'], 'mix': ['fix', 'six', 'nix'],
    'mom': ['tom', 'bomb'], 'monkey': ['donkey'], 'moon': ['noon', 'soon', 'june', 'tune'], 'mop': ['top', 'hop', 'pop', 'cop', 'bop'],
    'mouse': ['house', 'louse'], 'mouth': ['south'], 'mud': ['bud', 'dud', 'cud'], 'mug': ['bug', 'hug', 'jug', 'rug', 'tug', 'dug'],
    'mushroom': [], 'my': ['by', 'pie', 'tie', 'die', 'lie', 'hi', 'why', 'guy'],
}


def lesson_of(p):
    for L, (a, b) in LP.items():
        if a <= p <= b:
            return int(L)
    return None


def entry(text, kind):
    lemma = LEMMA.get(text, text)
    v = W.get(lemma)
    if v is None and text in PACK_ONLY:          # a lesson-pack word the FPR K ledger lacks (mice)
        ko, pos = PACK_ONLY[text]
        return {'w': text, 'lemma': lemma, 'm': True, 'first': text[0], 'ko': ko, 'pos': pos, 'pages': [], 'lessons': [],
                'cat': 'lesson pack FP.K.U1L1', 'alts': ALTS.get(text, []), 'rivals': RIVALS[text]}
    assert v is not None, f'{lemma} not in FPR K'
    pages = sorted(set(v.get('printed', []) + v.get('picture', []) + v.get('tg', [])))
    lessons = sorted({L for L in (lesson_of(p) for p in pages) if L is not None})
    ko, pos = GM.get(lemma, ['', ''])
    e = {'w': text, 'lemma': lemma, 'm': kind == 'm', 'first': text[0], 'ko': ko, 'pos': pos,
         'pages': pages[:8], 'lessons': lessons, 'cat': v.get('cat', '')}
    if kind == 'm':
        e['alts'], e['rivals'] = ALTS.get(text, []), RIVALS[text]
    return e


# every m-lemma of Unit 1 is a block (or excluded with a reason), and every block word is from Unit 1
all_m = sorted(k for k in W if k.lower().startswith('m') and in_unit1(k) and k.lower() not in {n.lower() for n in B['names']})
for k in all_m:
    t = next((t for t, l in LEMMA.items() if l == k), k)
    assert t in M_WORDS or k.lower() in EXCLUDED, f'Unit 1 m-word not handled: {k}'
for t in [w for w in OTHER if w not in PACK_OTHER] + [w for w in M_WORDS if w not in PACK_ONLY]:
    assert in_unit1(LEMMA.get(t, t)), f'not in FPR K Unit 1: {t}'
assert len(M_WORDS) == 18 and len(set(M_WORDS)) == 18
assert len(OTHER) == 26 and len(set(OTHER)) == 26 and not any('m' in w for w in OTHER)   # no m anywhere in the other words

words = [entry(w, 'm') for w in M_WORDS] + [entry(w, 'other') for w in OTHER]
for e in words:
    print(f"{'M' if e['m'] else ' '} {e['w']:9s} {e['ko'][:12]:12s} L{e['lessons'][:4]} p{e['pages'][:4]}")
print('m', sum(e['m'] for e in words), 'other', sum(not e['m'] for e in words))

# ── Lessons 2-10 (user 2026-12-08: "파닉스 lesson별 게임들은 lesson10까지는 이어서 할수 있게 … 이미지 및 음가는 콘스텔라에서") ──
# The words come from the Constella lesson packs through phonics-kit tools/lessons.py (the rule every lesson game shares):
# targets = lessons.lesson(n)['targets'] — the lesson's sound words with the pack's picture AND official recording; the
# block's `m` field means "has the lesson's sound" (the name stays from Lesson 1's /m/). Other words = the lesson pack's
# own `others`, then more pictured + recorded words of the 10 packs (a tower needs up to 36 - 11 = 25 of them):
# rhyme partners of the targets first (the rhyme traps of steps 4-6), then earlier lessons' words, then the rest.
# Like Lesson 1 (user 2026-11-22: "나머지 단어들은 m 단어 섞지마") an other word has the lesson's letter NOWHERE (for c: no k
# either), and its first sound is one the fox can name with a letter sound (no sh/ch/th/wh…, no soft c/g, a vowel only
# when it is short) — the wrong-block line says "It starts with /x/".
sys.path.insert(0, str(pathlib.Path.home() / 'Documents/Jini/2026/Phonics/phonics-kit/tools'))
import lessons as LS  # noqa: E402

N_OTHER = 26            # as many as Lesson 1 has
# the read check's rivals (src/core/sttCheck.ts, apiCheck.ts): the same word with another first sound — or, in the
# short-vowel lessons, with another vowel (bag → big, bug: the vowel is what those lessons teach; e is left out for short
# a — Korean ㅐ/ㅔ are one sound for most children). Common words a child knows; [] where there is none.
RIVALS_L = {
    # L2 short a
    'ant': [], 'apple': [], 'ax': ['ox'], 'bag': ['big', 'bug'], 'bat': ['bit', 'but'], 'cab': ['cub'], 'can': [],
    'cap': ['cup', 'cop'], 'cat': ['cut', 'cot'], 'fan': ['fin', 'fun'], 'hat': ['hit', 'hot', 'hut'], 'jam': [],
    'pan': ['pin', 'pun'], 'van': [],
    # L3 s
    'saw': ['paw', 'jaw', 'raw', 'law'], 'seal': ['meal', 'real', 'deal', 'heal'], 'see': ['bee', 'tea', 'knee', 'pea', 'tree'],
    'sink': ['pink', 'link', 'wink', 'ink'], 'sip': ['dip', 'hip', 'lip', 'tip', 'zip', 'rip'], 'soap': ['hope', 'rope'],
    'sock': ['rock', 'lock', 'clock', 'dock'], 'soup': ['hoop', 'loop'], 'spoon': ['moon', 'noon'], 'sun': ['run', 'fun', 'bun'],
    # L4 t
    'table': ['cable'], 'tail': ['mail', 'nail', 'sail', 'rail', 'pail'], 'ten': ['hen', 'pen', 'men', 'den'],
    'tent': ['bent', 'rent', 'went', 'sent', 'dent'], 'tie': ['pie', 'lie', 'die'], 'tiger': [],
    'toast': ['coast', 'roast', 'ghost', 'post'], 'toe': ['go', 'no', 'row', 'doe'], 'toy': ['boy', 'joy', 'soy'],
    'tub': ['rub', 'cub', 'sub'], 'turkey': [], 'turtle': [],
    # L5 p
    'paint': ['faint', 'saint'], 'pat': ['bat', 'cat', 'fat', 'hat', 'mat', 'rat', 'sat'], 'peach': ['beach', 'reach', 'teach'],
    'pencil': [], 'pie': ['tie', 'lie', 'die'], 'pop': ['top', 'hop', 'mop', 'cop', 'shop'], 'pot': ['hot', 'dot', 'not', 'lot', 'got'],
    # L6 n
    'nail': ['mail', 'tail', 'sail', 'rail', 'pail'], 'nap': ['map', 'cap', 'tap', 'lap', 'gap'],
    'nest': ['best', 'rest', 'vest', 'west', 'test'], 'net': ['wet', 'pet', 'jet', 'get', 'let', 'set', 'met'],
    'nose': ['rose', 'hose', 'toes', 'goes'], 'nut': ['cut', 'hut', 'but', 'shut'],
    # L7 short i
    'big': ['bag', 'bug', 'beg'], 'fin': ['fan', 'fun'], 'fish': [], 'hit': ['hat', 'hot', 'hut'], 'inch': [], 'ink': [],
    'lip': ['lap'], 'pin': ['pan', 'pen'], 'sit': ['sat', 'set'], 'tip': ['tap', 'top'],
    # L8 c
    'cake': ['bake', 'lake', 'make', 'rake', 'take', 'wake', 'snake'], 'car': ['far', 'jar', 'star', 'bar'],
    'comb': ['home', 'foam'], 'cook': ['book', 'look', 'hook', 'took'], 'cow': ['how', 'now', 'wow', 'bow'], 'cup': ['pup', 'up'],
    'cut': ['nut', 'hut', 'but', 'shut'],
    # L9 f
    'fat': ['bat', 'cat', 'hat', 'mat', 'pat', 'rat', 'sat'], 'feather': ['weather', 'leather'],
    'fit': ['bit', 'hit', 'kit', 'sit', 'pit'], 'foot': ['put'], 'fork': ['pork', 'cork'],
    # L10 d
    'dad': ['bad', 'sad', 'mad', 'had', 'pad'], 'desk': [], 'dig': ['big', 'pig', 'wig', 'fig'],
    'dip': ['tip', 'hip', 'lip', 'sip', 'zip', 'ship'], 'dog': ['log', 'fog', 'frog', 'hog', 'jog'], 'doll': [],
    'door': ['floor', 'more', 'four', 'poor'], 'dry': ['try', 'cry', 'fry'], 'duck': ['luck', 'truck', 'tuck'],
}
# a word in two lessons with another sound to check: the lesson decides (cat in L2 short a → cut, cot; in L8 c → bat, hat …)
RIVALS_BY = {(2, 'can'): [], (8, 'can'): ['man', 'fan', 'pan', 'ran', 'tan', 'van'],
             (2, 'cap'): ['cup', 'cop'], (8, 'cap'): ['map', 'tap', 'lap', 'nap', 'gap'],
             (2, 'cat'): ['cut', 'cot'], (8, 'cat'): ['bat', 'fat', 'hat', 'mat', 'pat', 'rat', 'sat'],
             (2, 'fan'): ['fin', 'fun'], (9, 'fan'): ['can', 'man', 'pan', 'ran', 'tan', 'van'],
             (7, 'fin'): ['fan', 'fun'], (9, 'fin'): ['pin', 'win', 'tin', 'bin', 'thin', 'chin'],
             (7, 'fish'): [], (9, 'fish'): ['dish', 'wish'],
             (2, 'cab'): ['cub'], (2, 'bat'): ['bit', 'but']}
ALTS_L = {'see': ['sea'], 'tail': ['tale'], 'toe': ['tow'], 'nose': ['knows'], 'ax': ['axe'], 'pie': ['pi']}
HARD_G = {'gift', 'girl', 'give', 'get', 'geese', 'gecko', 'giggle'}


def first_ok(w):
    """the fox can name this word's first sound with one letter sound"""
    if w[:2] in LS.DIGRAPHS or (w[0] == 'c' and w[1:2] in ('e', 'i', 'y')) or (w[0] == 'g' and w[1:2] in ('e', 'i', 'y') and w not in HARD_G):
        return False
    return w[0] not in 'aeiou' or not LS.NOT_SHORT.match(w)


def mark_of(w, sound, kind):
    """which letter of the word the block's end shows at steps 1-2 (and darker at step 3): the first letter; in a short-vowel
    lesson the first vowel (bag → a, bed → e) — the letter that decides there"""
    if kind == 'vowel':
        for i, ch in enumerate(w):
            if ch in 'aeiou':
                return i
    return 0


L_INFO = {n: LS.lesson(n) for n in LS.ALL}
POOL = {}                                  # every pictured + recorded word of the 10 packs → (first lesson, pack entry)
for n in LS.ALL:
    for e in L_INFO[n]['targets'] + L_INFO[n]['others']:
        POOL.setdefault(e['w'].lower(), (n, e))
lesson_out = [{'n': 1, 'tb_id': 'FP.K.U1L1', 'sound': 'm', 'label': 'Mm', 'letters': 'Mm', 'kind': 'consonant'}]
for n in LS.ALL[1:]:
    L = L_INFO[n]
    snd, kind = L['sound'], L['kind']
    tg = [e['w'].lower() for e in L['targets']]
    banned = {snd, 'k'} if snd == 'c' else {snd}
    ok_other = lambda w: (LS.is_other(w, snd, kind) and not (banned & set(w)) and first_ok(w) and w not in tg)
    rivals = {w: RIVALS_BY.get((n, w), RIVALS_L.get(w)) for w in tg}
    missing = [w for w, r in rivals.items() if r is None]
    assert not missing, f'L{n}: no rivals written for {missing}'
    rhyme = {r for rs in rivals.values() for r in rs} | {o for o in POOL for w in tg if len(o) > 3 and len(w) > 3 and o[-3:] == w[-3:]}
    own = [e['w'].lower() for e in L['others']]
    rest = sorted((w for w in POOL if w not in own), key=lambda w: (w not in rhyme, POOL[w][0] > n, POOL[w][0], w))
    others = [w for w in dict.fromkeys(own + rest) if ok_other(w)][:N_OTHER]
    assert len(others) == N_OTHER, f'L{n}: only {len(others)} other words'
    ent = lambda w: POOL[w][1] if w not in tg else next(e for e in L['targets'] if e['w'].lower() == w)
    ws = []
    for w in tg:
        e = {'w': w, 'm': True, 'first': w[0], 'ko': ent(w).get('ko') or '', 'alts': ALTS_L.get(w, []), 'rivals': rivals[w]}
        if mark_of(w, snd, kind):
            e['mark'] = mark_of(w, snd, kind)
        ws.append(e)
    for w in others:
        e = {'w': w, 'm': False, 'first': w[0], 'ko': ent(w).get('ko') or ''}
        if mark_of(w, snd, kind):
            e['mark'] = mark_of(w, snd, kind)
        ws.append(e)
    letters = snd.upper() + snd
    lesson_out.append({'n': n, 'tb_id': L['tb_id'], 'sound': snd, 'label': L['label'], 'letters': letters, 'kind': kind, 'words': ws})
    traps = [w for w in others if w in rhyme]
    print(f"L{n:<2} {L['tb_id']} /{snd}/ targets {len(tg):2}: {' '.join(tg)}")
    print(f"{'':20}others {len(others)}: {' '.join(others)}   (rhyme traps: {' '.join(traps) or '-'})")

out = {
    'book': 'FPR K (From Phonics to Reading K) · Unit 1 (Lessons 1-5) · Unit 2 (Lessons 6-10)',
    'source': 'Lesson 1: SAD·FPR 단어 연구 자료집 v1.0 (2026-10-05) · b2_book_FPRK.json + lesson pack FP.K.U1L1; '
              'Lessons 2-10: the Constella lesson packs (phonics-kit tools/lessons.py)',
    'target': 'm',
    'excluded': EXCLUDED,
    # Lesson 1's blocks (kept here too: the tools and QA scripts read `words`)
    'words': words,
    # the lessons in order: Lesson 1's words are `words` above (no copy); Lessons 2-10 carry their own
    'lessons': lesson_out,
}
dst = ROOT / 'src' / 'data' / 'words.json'
dst.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')
print('→', dst)
