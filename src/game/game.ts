// Game flow: two players take turns. Pick a block whose word starts with m → it slides out, floats up big, the fox
// says it, and the player must read it aloud (phonics-api, else whisper on the device) to keep it. A block that
// doesn't start with m won't come out: it sticks, the fox says its first sound, and the turn goes to the friend.
// When every m-block is out the tower falls ("와르르") and the player with more blocks wins.
// Three wrong blocks in a game (✕ marks on the player's card; two at level 6) and the tower falls on that player: the
// friend wins (user: "플레이어가 3번 잘못 눌렀을경우는 탑이 무너지게 해줘" — counted per player over the whole game, Jenga rule).
// The level (levels.ts) sets the tower: its height, what the block ends show, rhyme traps, the ✕ allowed.
// The lesson (levels.ts, 1-10) sets the words: its sound's words are the blocks to pull (the `m` blocks — named after
// Lesson 1's /m/), and the fox's lines that name the sound follow it (lessonLines).
// The read turn follows the phonics-kit rules of 2026-11-22 (README "설명 SKIP · 말하기 차례"): SKIP on the how-to, a jump
// button in every say turn, and the block only for a reading that was judged right — nobody gets it otherwise.
import { holdMusic, preload, sfx } from '../core/audio';
import { micBlocked, micSupported, openMic, prepareForStt, type Mic } from '../core/mic';
import { scoreReading } from '../core/readCheck';
import { isTalking, say, stopSpeech, wait, type Part } from '../core/speech';
import { check, sttState, sttWhenReady } from '../core/stt';
import { apiCheck } from '../core/apiCheck';
import '../vendor/phonics-progress.js';
import { earn, starsFor } from '../ui/rewards';
import type { Confetti } from '../ui/confetti';
import type { Fox } from '../ui/fox';
import type { Got, Hud } from '../ui/hud';
import cardList from '../data/cards.json';
import { rng, shuffle } from './anim';
import { Cheer } from './cheer';
import { Praise } from './praise';
import { collapse } from './collapse';
import type { Stage } from './stage';
import { LEVELS, loadLevel, mFor, nextLevel, verdict, type Level, type LevelState } from './levels';
import { LAYERS, LAYERS_Q, M_PER_GAME, TITLE_LAYERS, rhymes, type Block, type Tower, type WordInfo } from './tower';

type Heard = string | null | 'nomic' | 'cant';
/** 'cant' = nothing could judge the reading; 'off' = the turn is over (jump, Home) and the result is dropped */
type HearResult = 'ok' | 'miss' | 'silence' | 'nomic' | 'again' | 'cant' | 'off';
/** how a say turn ended: only 'read' wins the block ('jump' = the jump button, 'tried' = two wrong tries, 'quiet' =
 *  silence twice, 'cant' = no microphone or nothing to judge the reading with) */
type ReadEnd = 'read' | 'jump' | 'tried' | 'quiet' | 'cant';
/** praise lines: only at a player's first success and every 3rd in a row (praise.ts) */
const GREAT = ['t:great1', 't:great2', 't:great3'];
const IDLE_HINT_MS = 16000;
/** no touch for this long in a turn: the arrows around the tower (they show it can be turned) */
const SPIN_HINT_MS = 7000;
/** wrong tries before the fox says "Good try!" and the turn goes on without the block (phonics-kit rule 2026-11-22) */
const MAX_MISSES = 2;
/** how long the mic waits for a voice: the first try, and after the fox read the word again (silence: ~20 s in all
 *  with the lines, then the turn goes on without the block) */
const WAIT_MS = [7000, 8000];
/** the m-words still to come on this device: each game takes the next 11-17 (the level's `m`, levels.ts LEVELS) of the
 *  lesson's sound words (Lesson 1: the lesson pack's 18 m-words); Lessons 2-10 keep their own deck (their sound's words) */
const deckKey = (lesson: number) => (lesson === 1 ? 'pj.mdeck.v1' : `pj.mdeck.v1.L${lesson}`);

/** an FPR K lesson (words.json `lessons`; Lesson 1 = the /m/ blocks): its sound, the letters shown with it ('Mm', 'Aa'),
 *  consonant or short vowel, and its block words (m = has the sound) */
export interface Lesson { n: number; tb_id: string; sound: string; label: string; letters: string; kind: 'consonant' | 'vowel'; words: WordInfo[] }
/** the tutor lines that name the lesson's sound (tools/build_voice.py): Lesson 1 keeps its /m/ lines, a consonant lesson
 *  has its letter's own ("Find a block that starts with s!"), a short-vowel lesson the "this sound" lines — the target
 *  words have the vowel inside too (cat, fin), so "starts with" would be wrong there. Each is followed by the sound. */
export function lessonLines(L: Lesson) {
  const k = L.n === 1 ? '' : L.kind === 'vowel' ? '_v' : `_${L.sound}`;
  return { rule: `t:rule${k}`, look: `t:look${k}`, allout: `t:allout${k}`, sound: `s:${L.sound}`, vowel: L.kind === 'vowel' };
}
/** the result book's LEVEL UP!: the next game's step, or a new lesson */
export interface LevelUp { lesson: number; level: number; letters: string; newLesson: boolean }
/** m-words that have a picture card (public/cards/<word>.webp, from tools/import_cards.py) */
const CARDS = new Set(cardList as string[]);
const cardUrl = (w: string) => CARDS.has(w) ? new URL(`./cards/${w}.webp`, location.href).href : null;

/** a one-shot gate a button opens (the how-to's SKIP, the jump button): lines raced against it end the moment it is tapped */
interface Gate { done: boolean; p: Promise<void>; open: () => void }
function gate(): Gate {
  let res = () => {};
  const g: Gate = { done: false, p: new Promise<void>((r) => { res = r; }), open: () => { g.done = true; res(); } };
  return g;
}

/** something on this device can judge a reading: the company phonics-api (a key, the server up) or the on-device
 *  recogniser (loaded or still loading) */
function canJudge() {
  const st = sttState();
  return !!window.PhonicsAPI?.usable() || st === 'ready' || st === 'loading';
}

/** did the child say the target word? lenient: near misses and split compounds ("mail box") count (test hook only) */
export function heardOk(target: string, text: string) {
  return scoreReading(target, text).ok || scoreReading(target, text.replace(/\s+/g, '')).ok;
}

/** dev server only: what the recogniser made of each try → .qa/heard.jsonl (text and scores, never audio) */
function devlog(o: Record<string, unknown>) {
  if (import.meta.env.DEV) void fetch('/__pjlog', { method: 'POST', body: JSON.stringify({ t: new Date().toISOString(), ...o }) }).catch(() => undefined);
}

export class Game {
  /** lost = collected blocks given up for a wrong block (one each, while there are any) */
  players: { got: Got[]; strikes: number; lost: number }[] = [{ got: [], strikes: 0, lost: 0 }, { got: [], strikes: 0, lost: 0 }];
  turn = 0;
  state: 'off' | 'intro' | 'choose' | 'busy' | 'end' = 'off';
  firstGame = true;
  /** the players' animals, picked on the title (ui/picker.ts) */
  animals: [string, string] = ['bunny', 'kitty'];
  /** test hooks: ?fake=1 replaces the microphone with this queue (string = what was heard, null = silence) */
  test = { fake: false, heard: [] as Heard[], log: [] as string[] };
  /** test hook (?m=map,mug): these m-words are in the next tower whatever the deck says */
  forceM: string[] = [];
  /** the level the next START plays (one for the device, levels.ts; ?lesson=N / &step=K links set it, main.ts) and the
   *  poor games in a row before it */
  lv = loadLevel();
  /** the level of the game being played (its step and its lesson) */
  private playing: Level = LEVELS[0];
  private playingN = 1;
  private playingL = 1;
  /** the lesson whose words are in the tower now, and its words */
  private L: Lesson;
  private words: WordInfo[];
  lastHeard: string | null = null;
  private session = 0;
  private idleAt = 0;
  private listening = false;
  private voiceOn = false;
  private listenAbort = false;
  private stopNow = false;
  private wantReplay = false;
  /** the say turn's jump gate (the jump button opens it) and the how-to's SKIP gate */
  private jumpGate = gate();
  private howGate = gate();
  /** bumped at each say turn and at a jump: a reading still being judged for a turn that is over is dropped */
  private sayTok = 0;
  /** the jump button's guide was shown in this game (once, on the first quiet turn) */
  private jumpTold = false;
  /** m-words pulled but not read in this game (nobody got the block) and when the game started — the progress record */
  private unread = 0;
  private startedAt = 0;
  private greatIdx = 0;
  /** who gets a praise line now (praise.ts): a right block picked and a word read are each a success */
  private praise = new Praise(2);
  private mic: Mic | null = null;
  private cheer: Cheer;

  constructor(private stage: Stage, private tower: Tower, private hud: Hud, private fox: Fox, private confetti: Confetti,
    private lessons: Lesson[], private seed?: number) {
    this.L = lessons[0]; this.words = this.L.words;
    stage.onTap = (e) => { this.idleAt = performance.now(); if (this.state === 'choose') { const b = tower.pick(e.ndc); if (b) void this.choose(b); } };
    stage.onHover = (e) => tower.hover(this.state === 'choose' && e ? tower.pick(e.ndc) : null);
    stage.onUserTurn = () => { hud.swipe(false); this.idleAt = performance.now(); };
    // no left / right buttons (user: "좌우 버튼 필요없고 … 원위치 버튼만 하나"): turning is a drag, this button goes back
    hud.onResetView = () => { stage.resetView(); hud.swipe(false); this.idleAt = performance.now(); };
    // the mic is already listening: a tap before talking does nothing, a tap after talking says "I'm done"
    hud.onMic = () => { if (this.listening) { if (this.voiceOn) this.stopNow = true; } else if (isTalking()) stopSpeech(); };
    hud.onListen = () => { this.wantReplay = true; if (this.listening) this.listenAbort = true; else stopSpeech(); };
    hud.onJump = () => this.jump();
    hud.onHowSkip = () => this.skipHow();
    hud.onWord = (w) => { void say([`w:${w}`]); };
    stage.tick(() => this.idleCheck());
    this.cheer = new Cheer(stage);
  }

  private alive(s: number) { return s === this.session; }
  private log(m: string) { this.test.log.push(`${(performance.now() / 1000).toFixed(1)} ${m}`); }

  /** stop whatever is going on (Home, Play again) */
  abort() {
    this.session++;
    stopSpeech();
    this.listenAbort = true;
    this.jumpGate.open(); this.howGate.open();
    this.hud.howSkip(false);
    this.closeMic();
    holdMusic(false);
    this.hud.showRead(false);
    this.hud.hideCard();
    this.cheer.clear();
    this.stage.focus(false);
    this.hud.busy(false);
    this.hud.swipe(false);
    this.stage.controls = true;
    this.state = 'off';
  }

  private closeMic() { this.mic?.close(); this.mic = null; }

  /** the words of lesson n (1-10) for the next tower */
  private useLesson(n: number) {
    this.L = this.lessons[n - 1] ?? this.lessons[0];
    this.words = this.L.words;
  }
  /** the lesson on screen (the tower's words): its number, letters, sound */
  get lesson() { return this.L; }

  /** The words for one tower: nM m-words, the next ones from the deck (take = the game starts and uses them up;
   *  otherwise a preview, e.g. the title tower), and the rest of the layers × 3 blocks from the other words —
   *  (the other words have no lesson letter anywhere since 2026-11-22, so `trap` below is empty; kept for a word list that
   *  has one). rhyme: the other words that rhyme with these m-words first (pan/man, cap/map … — levels 4-6).
   *  A lesson with fewer sound words than the level asks for (Lesson 6 has 6, Lesson 5 has 7) brings each of them twice
   *  at most: nM is capped at twice their number and the second blocks repeat words of this tower. */
  pickWords(r: () => number, take: boolean, nM = M_PER_GAME, layers = LAYERS, rhyme = false): WordInfo[] {
    const ms = this.words.filter((w) => w.m), byW = new Map(ms.map((w) => [w.w, w]));
    nM = Math.min(nM, ms.length * 2);
    const n = Math.min(nM, ms.length);
    const DECK_KEY = deckKey(this.L.n);
    let deck: string[] = [];
    try { deck = (JSON.parse(localStorage.getItem(DECK_KEY) ?? '[]') as string[]).filter((w) => byW.has(w)); } catch { deck = []; }
    const pick = this.forceM.filter((w, i, a) => byW.has(w) && a.indexOf(w) === i).slice(0, n);
    const rest = deck.filter((w) => !pick.includes(w));
    while (pick.length < n) {
      if (!rest.length) {
        // a fresh round of all the m-words (keep it for the next game too)
        const fresh = shuffle(ms.map((w) => w.w), r).filter((w) => !pick.includes(w));
        rest.push(...fresh); deck.push(...fresh);
      }
      pick.push(rest.shift()!);
    }
    const left = deck.filter((w) => !pick.includes(w));
    try { localStorage.setItem(DECK_KEY, JSON.stringify(take ? left : [...pick.filter((w) => !this.forceM.includes(w)), ...left])); } catch { /* private mode */ }
    // the second blocks of a short word list: words of this tower again
    const again = shuffle([...pick], r).slice(0, nM - n);
    const others = this.words.filter((w) => !w.m);
    const trap = others.filter((w) => w.w.includes(this.L.sound));
    let pool = shuffle(others.filter((w) => !trap.includes(w)), r);
    if (rhyme) {
      const mine = pick.map((w) => byW.get(w)!), rh = (o: WordInfo) => mine.some((m) => rhymes(o, m));
      pool = [...pool.filter(rh), ...pool.filter((o) => !rh(o))];
    }
    const fill = pool.slice(0, layers * 3 - nM - trap.length);
    return [...pick.map((w) => byW.get(w)!), ...again.map((w) => byW.get(w)!), ...trap, ...fill];
  }

  buildTower(take = false) {
    const r = rng(this.seed ?? ((Math.random() * 1e9) | 0));
    // a game: the lesson being played; the title: the lesson the next START plays
    this.useLesson(take ? this.playingL : this.lv.lesson);
    // a game: its level's tower (?layers= overrides the height); the title: the 10-layer words, the big first letters
    const lv = this.playing, layers = LAYERS_Q || lv.layers;
    this.tower.ends = take ? lv.ends : 'big';
    this.stage.setLayers(take ? layers : LAYERS);
    const words = take ? this.pickWords(r, true, LAYERS_Q ? mFor(layers) : lv.m, layers, lv.traps) : this.pickWords(r, false);
    if (!take) {
      // the title tower = the next game's words (plus a few more: the title tower is taller), set out for show: an
      // m-word on the front face of every long layer (slot 2 faces the title camera), the other m-words in the cross
      // layers
      const extra = shuffle(this.words.filter((w) => !w.m && !words.includes(w)), r).slice(0, Math.max(0, TITLE_LAYERS * 3 - words.length));
      const all = [...words, ...extra];
      const nM = all.filter((w) => w.m).length, front = Math.ceil(TITLE_LAYERS / 2);
      const plan: number[][] = Array.from({ length: TITLE_LAYERS }, (_, l) => (l % 2 === 0 ? [2] : []));
      const cross = shuffle(Array.from({ length: TITLE_LAYERS - front }, (_, i) => i * 2 + 1), r);
      let left = nM - front;
      for (const l of cross) if (left > 0) { plan[l] = [Math.floor(r() * 3)]; left--; }
      for (const l of cross) if (left > 0) { plan[l] = [0, 2]; left--; }
      this.tower.build(all, r, TITLE_LAYERS, nM >= front && left === 0 && all.length === TITLE_LAYERS * 3 ? plan : undefined);
      // and a few blocks lying about on the table: words that are not in the tower (two m-words, two others)
      const inTower = new Set(all.map((w) => w.w));
      const rest = shuffle(this.words.filter((w) => !inTower.has(w.w)), r);
      const ms = rest.filter((w) => w.m), os = rest.filter((w) => !w.m);
      this.tower.scatter([ms[0], os[0], ms[1], os[1]].filter(Boolean), r);
      return;
    }
    this.tower.build(words, r, layers, undefined, lv.traps);
    // the picture cards of this tower's m-words, ready before anyone pulls a block
    for (const w of words) { const u = w.m && cardUrl(w.w); if (u) new Image().src = u; }
  }

  async start() {
    this.abort();
    const s = this.session;
    this.players = [{ got: [], strikes: 0, lost: 0 }, { got: [], strikes: 0, lost: 0 }]; this.turn = 0; this.greatIdx = 0;
    this.praise.reset();
    this.jumpTold = false; this.unread = 0; this.startedAt = performance.now();
    this.playingN = this.lv.level; this.playing = LEVELS[this.playingN - 1]; this.playingL = this.lv.lesson;
    this.useLesson(this.playingL);
    const ln = lessonLines(this.L);
    this.hud.reset(); this.hud.setLevel(this.playingN, this.playing.strikes, this.L);
    this.hud.setAnimals(this.animals); this.hud.setTurn(0, false); this.hud.screen('game');
    this.buildTower(true);
    void this.tower.dropIn(() => sfx('tick'));
    this.stage.home();
    this.state = 'intro'; this.hud.busy(true);
    this.log('start');
    void preload(['t:welcome', 't:howto1', ln.rule, ln.sound, ln.look, ...(ln.vowel ? ['t:nothave'] : []), 't:howto2', 't:howto3', 't:howto4', 't:rotate', 't:turn1', 't:turn2', 't:perfect', 't:sayit', ...GREAT, 't:again', 't:louder', 't:goodtry', 't:jump', 't:uhoh', 't:startswith', 't:strike2', 't:strike3']);
    // the first game gets the whole how-to (user: "게임소개 tts"), later games just the reminder. SKIP (bottom centre)
    // stops the voice at once and the first turn starts (phonics-kit rule 2026-11-22)
    const first = this.firstGame;
    const how = this.howGate = gate();
    const line = (parts: Part[]) => Promise.race([say(parts), how.p.then(() => false)]);
    const more = () => this.alive(s) && !how.done;
    this.hud.howSkip(true);
    let turned = false;
    this.fox.speakAs('talk'); this.fox.hop();
    await line(first ? ['t:welcome', 0.35, 't:howto1'] : ['t:welcome']);
    if (more()) {
      this.fox.speakAs('point');
      await line([ln.rule, 0.3, ln.sound, 0.2, ln.sound]);
    }
    if (more() && first) {
      this.fox.speakAs('talk');
      // "… pick a wrong block three times, and the tower falls!" — not at a level with two ✕ (strike2 warns after the first)
      await line(['t:howto2', 0.35, 't:howto3', ...(this.playing.strikes === 3 ? [0.35, 't:howto4'] : [])]);
    }
    if (more() && first) {
      this.stage.turnBy(-40); turned = true;
      await line(['t:rotate']);
    }
    if (!this.alive(s)) return;
    this.hud.howSkip(false);
    this.firstGame = false;
    if (turned) this.stage.turnBy(40);
    await this.beginTurn(s);
  }

  /** SKIP while the fox explains: its voice stops at once and the first turn starts */
  private skipHow() {
    if (this.state !== 'intro' || this.howGate.done) return;
    sfx('tap');
    this.log('skip how-to');
    this.howGate.open();
    stopSpeech();
  }

  private async beginTurn(s: number) {
    this.hud.setTurn(this.turn);
    this.hud.busy(false);
    this.stage.controls = true;
    sfx('turn');
    this.state = 'choose';
    this.idleAt = performance.now();
    this.log(`turn ${this.turn + 1}`);
    this.fox.speakAs('point');
    await say([this.turn ? 't:turn2' : 't:turn1']);
    if (this.alive(s)) this.idleAt = performance.now();
  }

  async choose(b: Block) {
    const s = this.session;
    this.state = 'busy';
    this.hud.busy(true); this.hud.swipe(false);
    this.stage.controls = false;
    this.tower.hover(null);
    stopSpeech();
    this.log(`pick ${b.word.w} (${b.word.m ? 'm' : b.word.first})`);
    if (b.word.m) await this.right(b, s); else await this.wrong(b, s);
  }

  private async right(b: Block, s: number) {
    const w = `w:${b.word.w}`;
    void preload([w]);
    sfx('slide');
    this.fox.speakAs('happy'); this.fox.gesture('happy', 1600);
    // "Perfect! Pull it out!" plays to its end: the read prompt waits for it instead of cutting it mid-word (a block
    // without a picture card, the Korean line: it was still talking when the prompt came) - a praise line, so only when
    // this success gets one (praise.ts); otherwise the slide, the stars and the fox's hop say it
    const perfect = this.praise.success(this.turn) ? say(['t:perfect']) : Promise.resolve(true);
    // golden stars twinkle off its end while it slides out, as on the title (user: "인트로화면처럼 젠가 블럭 뺐을때는 별 파티클")
    await this.tower.pullOut(b, (x, y) => this.confetti.sparkle(x, y, 2, true));
    if (!this.alive(s)) return;
    sfx('whoosh');
    const pic = cardUrl(b.word.w);
    this.stage.focus(true);
    await this.tower.present(b, 0.47);
    if (!this.alive(s)) return;
    // it lands in the middle: Word Mashup's result-card pop — candy streaks, spinning stars, candy dots — then a golden
    // glow and turning rays behind it and its card, and a candy rain (user: "맞는 블럭 젠가를 뺐을때는 wordmashup에
    // 정답카드 나올때처럼 파티클 넣어줘")
    {
      const box = this.tower.presentedBox(b);
      sfx('burst');
      this.cheer.pop(box.cx, (box.y0 + box.y1) / 2, pic ? this.hud.cardSize().w : Math.min(box.x1 - box.x0, this.hud.cardSize().w));
    }
    if (pic) {
      // the block spins round and turns into its picture card (user: "블럭이 돌면서 이미지 카드가 나오면")
      const box = this.tower.presentedBox(b);
      const ready = this.hud.prepCard(pic, b.word.w, b.color, { x: box.cx, y: (box.y0 + box.y1) / 2 });
      sfx('whoosh');
      await this.tower.turnAway(b);
      await ready;
      if (!this.alive(s)) return;
      await this.hud.cardIn();
      if (!this.alive(s)) return;
    }
    await perfect;
    if (!this.alive(s)) return;
    this.hud.showRead(true); this.hud.micState('idle');
    const read = await this.readLoop(b, s);
    if (!read || !this.alive(s)) return;
    // no reading (jump, two wrong tries, silence): the run of successes starts again - not when nothing could judge it
    if (read !== 'read' && read !== 'cant') this.praise.miss(this.turn);
    if (read !== 'read') { await this.noBlock(b, s, read, !!pic); return; }
    // read it — the card turns back into the block, and the block flies onto the player's pile (user: "발음하면 이제
    // 다시 이미지 카드가 돌아서 블럭이 플레이어한테 가서 쌓이면")
    this.hud.micState('done');
    sfx('success');
    const c = this.stage.project(b.mesh.position);
    this.confetti.burst(c.x, c.y, 170);
    this.fox.speakAs('cheer'); this.fox.gesture('cheer', 2600); this.fox.hop();
    // the praise line only when this success gets one (praise.ts); the jingle, confetti and the fox's cheer always
    const talk = this.praise.success(this.turn) ? say([GREAT[this.greatIdx++ % GREAT.length]!]) : Promise.resolve(true);
    await wait(pic ? 450 : 700);
    if (!this.alive(s)) return;
    this.cheer.stop();                     // the glow and the rays go with the card
    if (pic) {
      await this.hud.cardOut();
      if (!this.alive(s)) return;
      await this.tower.turnBack(b);
      if (!this.alive(s)) return;
      await wait(150);
    }
    const me = this.players[this.turn];
    me.got.push({ word: b.word, color: b.color });
    earn();                                // one block in the wallet for the animal shop (kept if the block is lost later)
    const tgt = this.hud.chipSlot(this.turn, me.got);
    sfx('whoosh');
    this.stage.focus(false);
    await this.tower.flyTo(b, tgt.x, tgt.y);
    if (!this.alive(s)) return;
    sfx('pop');
    this.hud.land(this.turn, me.got.length);
    this.hud.showRead(false);
    this.log(`got ${b.word.w} → P${this.turn + 1} = ${me.got.length}`);
    await talk;
    if (!this.alive(s)) return;
    await this.next(s);
  }

  /** The word was not read — the jump button, two wrong tries ("Good try!"), silence, or nothing to judge it with:
   *  nobody gets the block (phonics-kit rule 2026-11-22, user: "넘어가되 보상 없음"). The card turns back into the
   *  block, it shrinks away where it floats, and the turn passes. ("Good try!" is a miss's consolation, not praise:
   *  it is not gated by praise.ts - user 2026-12-02.) */
  private async noBlock(b: Block, s: number, why: ReadEnd, pic: boolean) {
    this.unread++;
    this.log(`no block ${b.word.w} (${why})`);
    this.hud.showRead(false);
    this.cheer.stop();
    let talk: Promise<boolean> = Promise.resolve(true);
    if (why === 'tried') { this.fox.speakAs('talk'); talk = say(['t:goodtry']); }
    if (pic) {
      await this.hud.cardOut();
      if (!this.alive(s)) return;
      await this.tower.turnBack(b);
      if (!this.alive(s)) return;
    }
    sfx('whoosh');
    this.stage.focus(false);
    await this.tower.vanish(b);
    if (!this.alive(s)) return;
    await talk;
    if (!this.alive(s)) return;
    await this.next(s);
  }

  /** the next player's turn, or the ending when the last m-block is out */
  private async next(s: number) {
    if (this.tower.mLeft() === 0) { await this.finish(s); return; }
    this.turn = 1 - this.turn;
    await this.beginTurn(s);
  }

  /** Model the word, then listen (phonics-kit rules 2026-11-22, the same in every phonics game). The block is the
   *  player's only for a reading that was judged right ('read'). The jump button skips the word ('jump'); two wrong
   *  tries end the turn kindly ('tried', "Good try!"); silence gets the word read once more, then — about 20 s in all —
   *  the turn goes on ('quiet'); no microphone, or nothing on this device that can judge a reading, skips it ('cant'):
   *  a voice alone is never a pass. The microphone opens once for the whole turn and the music stays off meanwhile. */
  private async readLoop(b: Block, s: number): Promise<ReadEnd | null> {
    const w = `w:${b.word.w}`;
    const tok = ++this.sayTok;
    const jump = this.jumpGate = gate();
    const over = () => !this.alive(s) || jump.done;
    let hearing: Promise<HearResult> | null = null;
    holdMusic(true);
    this.hud.canJump(true);
    try {
      this.fox.speakAs('say');
      if (!this.test.fake && !canJudge()) {
        // no key / server and no on-device recogniser: the fox reads the word, and the turn goes on without the block
        this.log(`can't judge ${b.word.w}: phonics-api ${window.PhonicsAPI?.status()} · recogniser ${sttState()}`);
        await this.sayCut([w]);
        return this.alive(s) ? (jump.done ? 'jump' : 'cant') : null;
      }
      await this.sayCut(['t:sayit', 0.15, w]);
      let misses = 0, quiet = 0, tries = 0;
      for (let round = 0; round < 12 && !over(); round++) {
        hearing = this.hear(b.word, s, tok, WAIT_MS[Math.min(quiet, 1)]);
        const r = await Promise.race([hearing, jump.p.then(() => 'off' as const)]);
        if (over()) break;
        this.log(`hear ${b.word.w}: ${r}${this.lastHeard != null ? ` "${this.lastHeard}"` : ''}`);
        if (r === 'ok') return 'read';
        if (r === 'nomic' || r === 'cant') return 'cant';
        if (r === 'off') continue;
        if (r === 'again') { this.fox.speakAs('say'); await this.sayCut([w]); continue; }
        this.hud.micState('miss');
        if (r === 'miss') {
          this.praise.miss(this.turn);
          if (++misses >= MAX_MISSES) return 'tried';
          this.fox.speakAs('talk');
          await this.sayCut(['t:again', 0.15, w]);
        } else {
          // silence: the fox reads it again and waits once more; quiet again → on, without the block
          if (++quiet >= 2) return 'quiet';
          // the first quiet turn of a game: the fox shows the jump button
          if (!this.jumpTold) { this.jumpTold = true; await this.jumpGuide(jump); if (over()) break; }
          this.fox.speakAs('talk');
          await this.sayCut(['t:louder', 0.15, w]);
        }
        if (++tries >= 2) this.hud.pulseListen(true);
      }
      if (!this.alive(s)) return null;
      return jump.done ? 'jump' : 'quiet';
    } finally {
      this.hud.canJump(false);
      // a reading still in the mic gives up within a frame (listenAbort); one being judged doesn't need the mic any more
      if (hearing) await Promise.race([hearing, wait(250)]);
      this.listening = false; this.voiceOn = false;
      this.closeMic();
      holdMusic(false);
    }
  }

  /** a line of the say turn: the jump button cuts it short (say() itself waits out the line's length) */
  private sayCut(parts: Part[]) {
    const j = this.jumpGate;
    return j.done ? Promise.resolve(false) : Promise.race([say(parts), j.p.then(() => false)]);
  }

  /** the jump button: no block for this word, the turn goes on at once */
  private jump() {
    if (!this.hud.jumpOn || this.jumpGate.done) return;
    sfx('tap');
    this.log('jump');
    this.sayTok++;                 // a reading still being judged is dropped
    this.listenAbort = true;
    this.jumpGate.open();
    stopSpeech();
  }

  /** "Want to skip? Tap the jump button!" — the hand taps the jump button twice while the fox says it (once a game,
   *  on the first quiet turn; Phonics Match's guide) */
  private async jumpGuide(jump: Gate) {
    const g = this.hud.jumpGuide();
    this.fox.speakAs('point');
    try {
      await this.sayCut(['t:jump']);
      if (!jump.done) await Promise.race([g.done, wait(1200), jump.p]);
    } finally { g.stop(); }
  }

  private async hear(word: WordInfo, s: number, tok: number, waitMs: number): Promise<HearResult> {
    const target = word.w;
    // the turn is over (the jump button, Home): whatever comes back from the mic or the checker is dropped
    const live = () => this.alive(s) && tok === this.sayTok;
    this.listenAbort = false; this.stopNow = false; this.voiceOn = false; this.lastHeard = null;
    if (this.wantReplay) { this.wantReplay = false; return 'again'; }
    if (this.test.fake) {
      this.listening = true; this.hud.micState('listening');
      const next = this.test.heard.length ? this.test.heard.shift()! : target;
      for (let i = 0; i < 12 && !this.listenAbort; i++) { this.hud.micLevel(0.3 + 0.5 * Math.abs(Math.sin(i))); await wait(70); }
      if (!live()) return 'off';
      this.listening = false; this.hud.micLevel(0);
      if (this.wantReplay) { this.wantReplay = false; this.hud.micState('idle'); return 'again'; }
      if (next === 'nomic' || next === 'cant') { this.hud.micState('idle'); return next; }
      if (next === null) { this.hud.micState('idle'); return 'silence'; }
      this.lastHeard = next;
      this.hud.micState('thinking'); await wait(300);
      if (!live()) return 'off';
      return heardOk(target, next) ? 'ok' : 'miss';
    }
    if (!micSupported() || micBlocked()) return 'nomic';
    if (!this.mic) {
      // first try of this turn: open the microphone (the browser asks for permission the very first time)
      const t0 = performance.now();
      const m = await openMic(() => this.listenAbort || !live() || performance.now() - t0 > 15000);
      if (!live()) { if (m.kind === 'ok') m.mic.close(); return 'off'; }
      if (m.kind === 'aborted') {
        if (this.wantReplay) { this.wantReplay = false; return 'again'; }
        devlog({ target, result: 'nomic', why: 'no answer to the permission prompt' });
        return 'nomic';
      }
      if (m.kind !== 'ok') { devlog({ target, result: 'nomic', why: m.kind === 'error' ? m.error : m.kind }); return 'nomic'; }
      this.mic = m.mic;
    }
    this.listening = true;
    const r = await this.mic.listen({
      startTimeoutMs: waitMs, maxMs: 4500, endSilenceMs: 800, guardMs: 300,
      // the cue plays the moment the microphone is really live; the first 300 ms (the cue itself) aren't judged
      onState: (st) => { if (st === 'waiting') { this.hud.micState('listening'); sfx('listen'); } else this.voiceOn = true; },
      onLevel: (v) => this.hud.micLevel(v),
      aborted: () => this.listenAbort || !live(),
      stopNow: () => this.stopNow,
    });
    if (!live()) return 'off';
    this.listening = false; this.voiceOn = false;
    this.hud.micLevel(0);
    if (r.kind === 'denied' || r.kind === 'error') {
      this.closeMic(); this.hud.micState('idle');
      devlog({ target, result: 'nomic', why: r.kind === 'error' ? r.error : r.kind });
      return 'nomic';
    }
    if (r.kind === 'aborted') { this.hud.micState('idle'); if (this.wantReplay) { this.wantReplay = false; return 'again'; } return 'silence'; }
    if (r.kind === 'silence') { this.hud.micState('idle'); devlog({ target, result: 'silence', lv: r.lv }); return 'silence'; }
    this.hud.micState('thinking');
    const pcm16 = await prepareForStt(r.pcm, r.sr);
    if (!live()) return 'off';
    // the company phonics-api first (a key on this device), the on-device whisper when it can't answer
    const api = await apiCheck(pcm16, word);
    if (!live()) return 'off';
    if (api) {
      this.lastHeard = api.heard;
      devlog({ target, by: 'phonics-api', result: api.verdict, heard: api.heard, d: api.d, ms: api.ms, voicedMs: r.voicedMs, lv: r.lv });
      if (api.verdict === 'silence') { this.hud.micState('idle'); return 'silence'; }   // no speech sound in it: never a pass
      return api.verdict === 'ok' ? 'ok' : 'miss';
    }
    if (sttState() === 'loading') await sttWhenReady(8000);
    if (!live()) return 'off';
    // nothing could judge this reading (no key / the server failed, and no on-device recogniser): the turn goes on
    // without the block — a clear voice alone is never a pass (phonics-kit rule 2026-11-22)
    if (sttState() !== 'ready') { devlog({ target, result: 'cant', why: `recogniser ${sttState()}` }); this.hud.micState('idle'); return 'cant'; }
    const out = await check(pcm16, target, word.alts ?? [], word.rivals ?? []);
    if (!live()) return 'off';
    if (!out) { devlog({ target, result: 'cant', why: 'check failed' }); this.hud.micState('idle'); return 'cant'; }
    this.lastHeard = out.text;
    devlog({ target, result: out.ok ? 'ok' : 'miss', text: out.text, exact: out.exact, sT: out.sT, gap: out.gap, rgap: out.rgap, rival: out.rival, pNo: out.pNo, ms: out.ms, voicedMs: r.voicedMs, lv: r.lv });
    return out.ok ? 'ok' : 'miss';
  }

  private async wrong(b: Block, s: number) {
    sfx('knock');
    this.fox.speakAs('talk');
    const anim = this.tower.stuck(b);
    const box = this.tower.layerScreenBox(b.layer);
    this.hud.letterPop(box.x0, box.y, b.word.w, b.color, b.word.mark ?? 0);
    // one more ✕ on this player's card
    const p = this.turn, me = this.players[p];
    me.strikes++;
    this.praise.miss(p);
    // and the newest collected block goes, if there is one (user 2026-11-22: "게임을 하기위해서 점수나 횟수 차감은
    // 있어야하는데"): it leaves the player's pile with a "−1" and the count drops. The ✕ rules stay as they are
    const lost = me.got.pop();
    if (lost) me.lost++;
    this.log(`strike ${me.strikes} P${p + 1}${lost ? ` · lost ${lost.word.w} → ${me.got.length}` : ''}`);
    setTimeout(() => { if (this.alive(s)) { sfx('wrong'); this.hud.setStrikes(p, me.strikes, true); if (lost) this.hud.lose(p, me.got); } }, 350);
    await wait(200);
    // "Uh-oh! pan — It starts with /p/ /p/"; in a short-vowel lesson "Uh-oh! bed — It doesn't have this sound: /a/ /a/"
    // (the first sound doesn't decide there: bag and bed both start with /b/)
    const ln = lessonLines(this.L);
    const why = ln.vowel ? ['t:nothave', 0.12, ln.sound, 0.3, ln.sound] : ['t:startswith', 0.12, `s:${b.word.first}`, 0.3, `s:${b.word.first}`];
    await say(['t:uhoh', 0.2, `w:${b.word.w}`, 0.35, ...why]);
    await anim;
    if (!this.alive(s)) return;
    if (me.strikes >= this.playing.strikes) { await this.topple(s); return; }
    if (me.strikes === this.playing.strikes - 1) {
      // one more and the tower falls: say so, while the two ✕ marks are up
      this.fox.speakAs('point');
      await say(['t:strike2']);
      if (!this.alive(s)) return;
    }
    this.turn = 1 - this.turn;
    await this.beginTurn(s);
  }

  /** the third wrong block: the tower falls on this player and the friend wins (Jenga rule — user's choice) */
  private async topple(s: number) {
    this.state = 'end';
    this.hud.busy(true);
    this.stage.controls = false;
    const loser = this.turn;
    this.log(`${this.playing.strikes} strikes → P${loser + 1} topples the tower`);
    this.fox.speakAs('talk');
    // "Three wrong blocks. The tower is falling!" — at two ✕ (level 6) "Now watch the tower!" (no new lines)
    await say([this.playing.strikes === 3 ? 't:strike3' : 't:watch']);
    if (!this.alive(s)) return;
    sfx('collapse');
    // the whole tower tips over: the ending's shove (push) left a nearly full tower standing
    await collapse(this.stage, this.tower, 3.4, 'tip');
    if (!this.alive(s)) return;
    await this.result(s, 1 - loser, true);
  }

  private async finish(s: number) {
    this.state = 'end';
    this.hud.busy(true);
    this.stage.controls = false;
    this.log('all m out');
    this.fox.speakAs('cheer'); this.fox.gesture('cheer', 2400);
    await say([lessonLines(this.L).allout]);
    if (!this.alive(s)) return;
    this.fox.speakAs('point');
    await say(['t:watch']);
    if (!this.alive(s)) return;
    sfx('collapse');
    await collapse(this.stage, this.tower, 3.4);
    if (!this.alive(s)) return;
    const a = this.players[0].got.length, b = this.players[1].got.length;
    await this.result(s, a > b ? 0 : b > a ? 1 : -1);
  }

  /** the result book after the tower is down (winner -1 = a tie; toppled = three wrong blocks brought it down) */
  private async result(s: number, winner: number, toppled = false) {
    const up = this.levelUp(toppled);
    this.record(winner, toppled);
    this.confetti.cannons(170);
    this.log(`result ${this.players[0].got.length}:${this.players[1].got.length} winner ${winner < 0 ? 'tie' : `P${winner + 1}`}`);
    this.hud.showResult(this.players, winner, this.playing.strikes, up);
    this.hud.screen('result');
    // LEVEL UP! pops in over the book with the success jingle (style.css .level-up waits 1.3 s)
    if (up) window.setTimeout(() => { if (this.alive(s)) sfx('success'); }, 1300);
    if (winner >= 0) {
      const ava = document.querySelector('.page.winner .ava');
      window.setTimeout(() => {
        if (!this.alive(s) || !ava) return;
        const r = ava.getBoundingClientRect();
        const x = r.x + r.width / 2, y = r.y + r.height * 0.15;
        this.confetti.burst(x, y, 80);
        this.confetti.sparkle(x, y - 8, 18, true);
      }, 720);
    }
    this.fox.speakAs('cheer'); this.fox.gesture('cheer', 3200); this.fox.hop();
    if (!this.alive(s)) return;
    await say([winner === 0 ? 't:win1' : winner === 1 ? 't:win2' : 't:tie']);
  }

  /** the next game's lesson and step (levels.ts): up after a game played well (the tower stood, ≥ 70 % of the pulled
   *  m-blocks read right) — after a lesson's last step on to the next lesson —, down a step after two poor ones in a row
   *  (it fell, or < 40 %). Returns what went up (the result book's LEVEL UP!), else null */
  private levelUp(toppled: boolean): LevelUp | null {
    const [p1, p2] = this.players;
    const read = p1.got.length + p2.got.length + p1.lost + p2.lost;
    const v = verdict(toppled, read, read + this.unread), was: LevelState = this.lv;
    this.lv = nextLevel(this.lv, v);
    this.log(`lesson ${this.playingL} level ${this.playingN} ${v} (${read}/${read + this.unread} read) → lesson ${this.lv.lesson} level ${this.lv.level}`);
    const newLesson = this.lv.lesson > was.lesson;
    if (!newLesson && this.lv.level <= was.level) return null;
    const L = this.lessons[this.lv.lesson - 1] ?? this.L;
    return { lesson: this.lv.lesson, level: this.lv.level, letters: L.letters, newLesson };
  }

  /** the game's line in the shared progress record of the phonics games (phonics-kit phonics-progress.js, key
   *  'phonics.progress'; setLevel when the level changes — levels.ts) */
  private record(winner: number, toppled: boolean) {
    const [p1, p2] = this.players;
    try {
      window.PhonicsProgress?.played('magic-block', {
        words: p1.got.length + p2.got.length + p1.lost + p2.lost,   // m-words read right = blocks won (lost ones too)
        lost: p1.lost + p2.lost,                     // collected blocks given up for a wrong block
        unread: this.unread,                         // m-words pulled but not read (jump, 2 wrong tries, silence, no judge)
        misses: p1.strikes + p2.strikes,             // wrong blocks picked (not m)
        p1: p1.got.length, p2: p2.got.length,
        stars1: starsFor(p1.got.length), stars2: starsFor(p2.got.length),   // the result book's stars (0-3)
        winner: winner + 1,                          // 1 | 2, 0 = a tie
        toppled,
        level: this.playingN,                        // the level (step) this game was played at
        lesson: this.playingL,                       // … in this FPR K lesson (1-10)
        time: Math.round((performance.now() - this.startedAt) / 100) / 10,
      }, { lower: ['unread', 'lost'], higher: ['stars1', 'stars2'] });
    } catch (e) { console.warn('progress', e); }
  }

  /** nobody has picked for a while: the fox points and one m-block glows */
  private idleCheck() {
    if (this.state !== 'choose' || isTalking()) return;
    const now = performance.now();
    // nobody has touched anything for a while: the arrows around the tower show it turns (user: "좌우 돌리라는 화살표만
    // 반응없을때 나오면") — they go at the next drag, tap or reset
    if (now - this.idleAt > SPIN_HINT_MS && !this.hud.swipeOn) this.hud.swipe(true);
    if (now - this.idleAt < IDLE_HINT_MS) return;
    this.idleAt = now;
    const ms = this.tower.inTower().filter((b) => b.word.m && this.tower.visible(b));
    if (!ms.length) { this.stage.turnBy(-90); return; }
    const { w, h } = this.stage.size;
    ms.sort((a, b) => { const pa = this.stage.project(a.mesh.getWorldPosition(a.mesh.position.clone())), pb = this.stage.project(b.mesh.getWorldPosition(b.mesh.position.clone())); return Math.hypot(pa.x - w / 2, pa.y - h / 2) - Math.hypot(pb.x - w / 2, pb.y - h / 2); });
    this.fox.speakAs('point');
    const ln = lessonLines(this.L);
    void say([ln.look, 0.2, ln.sound]);
    void this.tower.hint(ms[0]);
  }

  /** back to the title (Home) */
  toTitle() {
    this.abort();
    this.hud.reset();
    this.hud.screen('title');
    this.buildTower(false);
    this.onTitle();
  }
  /** the title screen takes over the new (shorter) tower: size, stack-up, sway (ui/title.ts) */
  onTitle: () => void = () => {};

  /** tests: hand out all but `leave` m-blocks (alternating players) so the ending can be checked quickly */
  debugFastForward(leave = 1) {
    const ms = this.tower.inTower().filter((b) => b.word.m);
    ms.slice(0, Math.max(0, ms.length - leave)).forEach((b, i) => {
      b.state = 'gone'; b.mesh.visible = false;
      const p = this.players[i % 2]; p.got.push({ word: b.word, color: b.color });
    });
    this.players.forEach((p, i) => this.hud.addWord(i, p.got, p.got.length));
  }
}
