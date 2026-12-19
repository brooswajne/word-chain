'use strict';
/* Fun stats shared by both modes: rarest word, longest word, best average word-rareness in a game.
 * Only the personal best of each is kept, not a history, and it's the same record whichever mode you play. */

const FUNSTATS_KEY = 'wordchain.funstats';

// Beyond the common-words frequency list, grade obscurity by how widely-established the word is
// (its ESDB size tier: 0 = recognised everywhere, higher = only in ever-broader word lists),
// so an uncommon-but-ordinary word like "skint" doesn't score the same flat max as a truly obscure one.
const RARITY_LEVELS = ESDB_GB.length;   // tiers 1..RARITY_LEVELS-1, plus "no tier at all" as the rarest level

/** How rare a word is, 0 (everyday) to 100 (obscure). */
function rareness(word) {
  const f = familiarity(word);
  if (f !== Infinity) return Math.round(90 * Math.min(f, RANK.size) / RANK.size);
  const level = TIER.has(word) ? TIER.get(word) : RARITY_LEVELS;   // untiered words are the rarest of all
  return Math.min(100, Math.round(90 + 10 * level / RARITY_LEVELS));
}

// A word the computer wouldn't even consider on Hard - already a generous vocabulary - is rare enough to celebrate.
function isWowWorthy(word) { return !VOCAB.hard.has(word); }

function emptyFunStats() { return { rarestWord: null, longestWord: null, bestAvgRareness: null }; }
let funStats = emptyFunStats();

function loadFunStats() {
  try {
    const saved = JSON.parse(localStorage.getItem(FUNSTATS_KEY));
    if (saved) funStats = { ...emptyFunStats(), ...saved };
  } catch (e) { /* start fresh */ }
}
function saveFunStats() {
  try { localStorage.setItem(FUNSTATS_KEY, JSON.stringify(funStats)); } catch (e) { /* private mode: not saved */ }
}

function resetFunStats() {
  funStats = emptyFunStats();
  saveFunStats();
}

const MIN_RAREST_WORD_LENGTH = 5;   // a short word can score as "rare" just for being an odd letter combo, not a find

/** Call once for each word the player plays (not the starter, not the computer's words). */
function noteWordPlayed(word) {
  const r = rareness(word);
  let changed = false;
  if (word.length >= MIN_RAREST_WORD_LENGTH && (!funStats.rarestWord || r > funStats.rarestWord.rareness)) {
    funStats.rarestWord = { word, rareness: r };
    changed = true;
  }
  if (!funStats.longestWord || word.length > funStats.longestWord.length) { funStats.longestWord = { word, length: word.length }; changed = true; }
  if (changed) saveFunStats();
  return r;
}

/** Call once per finished game with the average rareness of the player's own words that round. */
function noteGameAvgRareness(avg) {
  if (funStats.bestAvgRareness === null || avg > funStats.bestAvgRareness) {
    funStats.bestAvgRareness = avg;
    saveFunStats();
    return true;
  }
  return false;
}

function funStatsLines() {
  const lines = [];
  if (funStats.rarestWord) lines.push(`Rarest word: "${funStats.rarestWord.word}" (${funStats.rarestWord.rareness}/100)`);
  if (funStats.longestWord) lines.push(`Longest word: "${funStats.longestWord.word}" (${funStats.longestWord.length} letters)`);
  if (funStats.bestAvgRareness !== null) lines.push(`Best average rareness in a game: ${funStats.bestAvgRareness}/100`);
  return lines;
}

/** A brief "WOW!" badge next to the board, for a rare word. */
function wowReaction(word, score) {
  const el = document.getElementById('wow');
  if (!el) return;
  el.textContent = `🤯 Rare word! "${word}" (${score}/100)`;
  el.classList.remove('show');
  void el.offsetWidth;          // restart the animation if it's already showing
  el.classList.add('show');
  clearTimeout(wowReaction.timer);
  wowReaction.timer = setTimeout(() => el.classList.remove('show'), 1800);
}

loadFunStats();
