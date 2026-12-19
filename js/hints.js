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
