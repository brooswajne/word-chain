'use strict';
/* The computer player. */

/** Moves the computer may make at `level`: it avoids anything that even looks like a stem clash, if it can. */
function computerMoves(current, used, level) {
  const vocab = VOCAB[level];
  const careful = legalMoves(current, used, vocab, true);
  return careful.length ? careful : legalMoves(current, used, vocab);
}

const EASY_MIN_REPLIES = 2;      // Easy avoids moves that leave the player this many replies or fewer
const MEDIUM_SHARE = 0.5;        // Medium picks at random from this share of its moves (the best ones)

// How many extra replies (beyond the best move) Hard and Impossible will accept to play a more familiar word.
const REPLY_SLACK = { hard: 0, expert: 1 };

/**
 * Choose a move. Easy plays at random. Otherwise moves are ranked by how few replies they leave the human.
 *   Medium:           random pick from the best quarter.
 *   Hard, Impossible: shut the player down (fewest replies), but among moves that are equally good (Impossible:
 *                     nearly as good) play the most familiar word, so it doesn't reach for odd words needlessly.
 */
function pickMove(moves, used, level) {
  const ranked = moves
    .map(move => ({ move, replies: legalMoves(move, used.concat(move)).length }))
    .sort((a, b) => a.replies - b.replies);

  if (level === 'easy') {
    // Random, but never a move that leaves the player only one or two replies if there is a roomier choice.
    const roomy = ranked.filter(r => r.replies > EASY_MIN_REPLIES);
    const pool = roomy.length ? roomy : ranked;
    return pool[Math.floor(Math.random() * pool.length)].move;
  }

  if (level === 'hard' || level === 'expert') {
    const slack = ranked[0].replies === 0 ? 0 : REPLY_SLACK[level];      // a winning move is always taken
    const strong = ranked.filter(r => r.replies <= ranked[0].replies + slack);
    return strong.reduce((a, b) => (commonness(b.move) < commonness(a.move) ? b : a)).move;
  }

  if (ranked[0].replies === 0) return ranked[0].move;
  const best = ranked.slice(0, Math.max(2, Math.ceil(ranked.length * MEDIUM_SHARE)));
  return best[Math.floor(Math.random() * best.length)].move;
}

/** The next level up (from `level`) at which the computer still has a move, or undefined. */
function nextLevelWithMoves(current, used, level) {
  const here = LEVELS.findIndex(l => l.id === level);
  return LEVELS.slice(here + 1).map(l => l.id).find(id => computerMoves(current, used, id).length);
}
