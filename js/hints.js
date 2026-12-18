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

/** Message listing up to three legal moves, most familiar words first. */
function couldHavePlayed(current, used) {
  const moves = legalMoves(current, used);
  if (!moves.length) return 'You were stuck: there really was no move.';

  // Never suggest a word that might share a stem with one already played (sparse -> sparser).
  // Only if every legal move would trigger that warning do we fall back to those words, and say so.
  const clean = moves.filter(m => !used.some(u => possiblySameStem(u, m)));
  const picks = (clean.length ? clean : moves).sort((a, b) => familiarity(a) - familiarity(b)).slice(0, 3);

  const unusual = picks.filter(w => familiarity(w) === Infinity);
  const list = picks.map(w => (unusual.includes(w) ? w + '*' : w)).join(', ');
  let message = `You could have played: ${list}`;
  if (unusual.length) message += '   (* an unusual word)';
  if (!clean.length) message += '   (these might share a stem with an earlier word)';
  return message;
}
