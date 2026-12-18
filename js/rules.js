'use strict';
/* Which moves are legal. A move adds one letter anywhere, or changes one letter. */

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz';

/** Every word in `dict` one added or changed letter away from `word`. */
function neighbours(word, dict = ALL) {
  const candidates = new Set();
  for (let i = 0; i < word.length; i++) {
    for (const c of ALPHABET) if (c !== word[i]) candidates.add(word.slice(0, i) + c + word.slice(i + 1));  // change
  }
  for (let i = 0; i <= word.length; i++) {
    for (const c of ALPHABET) candidates.add(word.slice(0, i) + c + word.slice(i));                          // add
  }
  return [...candidates].filter(w => dict.has(w));
}

/**
 * Legal moves from `current` that don't repeat or clash with `used`.
 * `careful` also avoids words that merely look like a stem clash (the computer does this when it can).
 */
function legalMoves(current, used, dict = ALL, careful = false) {
  const clashes = careful ? possiblySameStem : sameStem;
  return neighbours(current, dict).filter(w => !used.some(u => clashes(u, w)));
}

/**
 * Why `word` can't be played right now, or null if it can.
 * Only an exact repeat is blocked. Stem matches (walk -> walked) are never blocked, because stems are hard to judge:
 * the player gets a warning instead (see submitWord).
 */
function whyIllegal(current, word, used) {
  if (!/^[a-z]+$/.test(word)) return 'Letters only, please.';
  if (BANNED.has(word)) return `"${word}" isn't allowed (a name, place, brand or abbreviation).`;
  if (!ALL.has(word)) return `"${word}" isn't in my dictionary.`;
  if (!neighbours(current).includes(word)) return `"${word}" isn't one added or changed letter away from "${current}".`;
  if (used.includes(word)) return `"${word}" has already been played.`;
  return null;
}
