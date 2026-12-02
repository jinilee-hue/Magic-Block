// When the fox praises (the phonics games' shared rule, user 2026-12-02: "게임 중간에 독려를 너무 많이 하는것도 학습에
// 방해가 되는거 같아"): a praise line ("Perfect!", "Awesome! You got the block!" …) plays only at the moments that
// matter - a player's first success of the game, and every 3rd success in a row (then the count starts again); the
// game's end keeps its own lines (allout, win, tie - not gated here). Every other success keeps its sound, the word's
// voice and the sparkle, without a praise line. A miss starts the count again. Each player has their own count.
// "Good try!" after two wrong tries is a miss's consolation, not praise: it is not gated here.
export class Praise {
  private had: boolean[] = [];
  private run: number[] = [];

  constructor(private players = 1) { this.reset(); }

  /** a new game */
  reset() {
    this.had = Array.from({ length: this.players }, () => false);
    this.run = Array.from({ length: this.players }, () => 0);
  }

  /** player p succeeded: true = say the praise line now */
  success(p = 0) {
    if (!this.had[p]) { this.had[p] = true; this.run[p] = 1; return true; }
    if (++this.run[p] >= 3) { this.run[p] = 0; return true; }
    return false;
  }

  /** player p missed: the count starts again */
  miss(p = 0) { this.run[p] = 0; }
}
