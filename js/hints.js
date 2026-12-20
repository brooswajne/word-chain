'use strict';
/* The "You could have played ..." suggestions shown when the player gives up or runs out of time. */

/** How familiar a word is: its frequency rank, or that of the common word it is a form of. Infinity = unusual. */
function familiarity(w) {
  let best = RANK.has(w) ? RANK.get(w) : Infinity;
  const consider = base => { if (RANK.has(base)) best = Math.min(best, RANK.get(base)); };
  for (const base of stemCandidates(w, COMMON_SET, true)) consider(base);
  if (BRIT_TWIN.has(w)) consider(BRIT_TWIN.get(w));
  for (const family of IRREGULAR_FAMILY.get(w) || []) IRREGULAR[family].forEach(consider);
  // Not in the frequency list, but a very established dictionary word (e.g. "spoilt"): still familiar.
  if (best === Infinity && TIER.get(w) === 0) best = RANK.size;
  return best;
}

/** Finer ordering for the computer: familiarity first, then the word's ESDB size tier (lower tier = more established). */
function commonness(w) {
  const f = familiarity(w);
  return f !== Infinity ? f : 100000 + (TIER.has(w) ? TIER.get(w) : 9) * 1000;
}

// Never suggest a word that might share a stem with one already played (sparse -> sparser): it's still legal
// (we only warn, never block, since stem detection isn't reliable enough to risk a false positive) but it's
// against the spirit of the rules, so a position where that's the only kind of move left counts as stuck too.
const cleanMoves = (current, used) => legalMoves(current, used).filter(m => !used.some(u => possiblySameStem(u, m)));

/** True if there's truly nothing left to play from here - not even a move that's only legal by sharing a
 * stem with something already played. legalMoves() alone isn't enough to tell: it can be non-empty while
 * every one of those moves is that kind of stem-duplicate, which is why this isn't just `!legalMoves(...).length`. */
function isStuck(current, used) { return !cleanMoves(current, used).length; }

/** Message listing up to three legal moves, most familiar words first. */
function couldHavePlayed(current, used) {
  const clean = cleanMoves(current, used);
  if (!clean.length) return 'You were stuck: there really was no move.';

  const picks = clean.sort((a, b) => familiarity(a) - familiarity(b)).slice(0, 3);
  const unusual = picks.filter(w => familiarity(w) === Infinity);
  const list = picks.map(w => (unusual.includes(w) ? w + '*' : w)).join(', ');
  let message = `You could have played: ${list}`;
  if (unusual.length) message += '   (* an unusual word)';
  return message;
}

// ---------- Solo mode: a path to a longer word ----------
const PATH_STEPS = 6;       // the most moves a suggested path may take
const PATH_BREADTH = 150;   // most words carried into the next step, to keep the search quick on a phone

/** Shortest paths from the end of `chain` to words longer than `base` letters, as { length: path }.
 * Each step is a clean move (see cleanMoves), familiar words tried first. */
function longerPaths(chain, base, familiarOnly, clashMemo) {
  const found = {};
  const seen = new Set(chain);
  // Comparing stems is the slow part, and backtracking asks about the same pairs again, so remember the answers.
  const clash = (u, w) => {
    const key = `${u} ${w}`;
    if (!clashMemo.has(key)) clashMemo.set(key, possiblySameStem(u, w));
    return clashMemo.get(key);
  };
  let frontier = [[chain[chain.length - 1]]];
  for (let step = 0; step < PATH_STEPS && frontier.length && !found[base + 2]; step++) {
    const next = [];
    for (const path of frontier) {
      if (next.length >= PATH_BREADTH) break;
      const moves = neighbours(path[path.length - 1])
        .filter(w => !seen.has(w) && !(familiarOnly && familiarity(w) === Infinity))
        .sort((a, b) => familiarity(a) - familiarity(b));
      for (const w of moves) {
        if (chain.some(u => clash(u, w)) || path.slice(1).some(u => clash(u, w))) continue;
        seen.add(w);
        const longer = path.concat(w);
        if (w.length > base && !found[w.length]) found[w.length] = longer;
        next.push(longer);
      }
    }
    frontier = next;
  }
  return found;
}

/**
 * Message showing how the game could have led to a word longer than `best` letters (two longer if it can, else one).
 * Starts from the current word; if nothing leads on from there, from the latest earlier word that does.
 * Everyday words are preferred: unusual ones are only used if no everyday path exists. Returns '' if there is no path.
 */
function pathToLonger(used, best) {
  const clashMemo = new Map();
  for (const familiarOnly of [true, false]) {
    for (let end = used.length; end > 0; end--) {
      const chain = used.slice(0, end);
      const base = Math.max(best, end === used.length ? chain[end - 1].length : 0);
      const found = longerPaths(chain, base, familiarOnly, clashMemo);
      const path = found[base + 2] || found[base + 1];
      if (!path) continue;
      const unusual = path.slice(1).filter(w => familiarity(w) === Infinity);
      const steps = path.map((w, i) => (i && unusual.includes(w) ? w + '*' : w)).join(' → ');
      const lead = end === used.length ? 'You could have reached' : `Going another way from "${chain[end - 1]}", you could have reached`;
      return `${lead} ${path[path.length - 1].length} letters: ${steps}` + (unusual.length ? '   (* an unusual word)' : '');
    }
  }
  return '';
}

// ---------- The idle hint ----------
// After a while without a move, say how many words could be played. With none left the game doesn't end by itself:
// the player presses "I'm stuck" (or runs out of time), and either way it counts as being trapped.
const HINT_AFTER_MS = 8000;      // below the shortest turn timer (10s), so the hint always shows first
let hintTimer = null;

function hintText(count) {
  if (!count) return '💡 There are no words you can play. Press "I\'m stuck" to finish.';
  return count === 1 ? '💡 There is 1 word you can play.' : `💡 There are ${count} words you can play.`;
}

function clearHint() {
  clearTimeout(hintTimer);
  hintTimer = null;
  const box = document.getElementById('hint');
  box.hidden = true;
  box.textContent = '';
}

/** Start waiting afresh: call when it becomes the player's turn. */
function armHint(current, used) {
  clearHint();
  hintTimer = setTimeout(() => {
    const box = document.getElementById('hint');
    box.textContent = hintText(cleanMoves(current, used).length);
    box.hidden = false;
  }, HINT_AFTER_MS);
}
