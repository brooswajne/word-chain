'use strict';
/* Solo mode: no opponent. Build the longest chain you can before you're stuck. */

const $ = id => document.getElementById(id);
const SHARE_URL = 'https://wibolton.github.io/word-chain/solo.html';

const MIN_STARTER_MOVES = 3;

let current;
let used;
let gameOver = false;
let gameTouched = false;               // true once the player has played a word this game (incl. their own opener)
let lastResult = null;                 // set when a game ends, read by the share text
let playerRarenesses = [];             // rareness score of each word played this game
let startingBest = 0;                  // this game's book's best score, as of when the game began
let revealTimer = null;
const STUCK_REVEAL_MS = 8000;

// ---------- Turn timer ----------
let timerId = null;
const TIMER_STEP_SECONDS = 10;
const timeLimitSeconds = () => (+$('timelimit').value || 0) * TIMER_STEP_SECONDS;   // 0 = off

function formatSeconds(n) {
  if (n === 0) return 'No timer';
  if (n < 60) return n + 's';
  return Math.floor(n / 60) + 'm' + (n % 60 ? ' ' + (n % 60) + 's' : '');
}
function showTimeLimit() { $('limitlabel').textContent = formatSeconds(timeLimitSeconds()); }

function stopClock() {
  clearInterval(timerId);
  timerId = null;
  $('clock').textContent = '';
}

function startClock() {
  stopClock();
  const seconds = timeLimitSeconds();
  if (!seconds) return;
  const deadline = Date.now() + seconds * 1000;
  const tick = () => {
    const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    $('clock').textContent = '⏱ ' + left + 's';
    $('clock').style.color = left <= 5 ? 'var(--cpu)' : 'var(--ink)';
    if (left === 0) {
      stopClock();
      if (!gameOver) endGame("Time's up! " + couldHavePlayed(current, used), 'timeout');
    }
  };
  tick();
  timerId = setInterval(tick, 250);
}

function sadShake() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelector('.card.board').classList.add('sad-shake');
  setTimeout(() => document.querySelector('.card.board').classList.remove('sad-shake'), 700);
}

function setCurrentWord() {
  const box = $('word');
  box.replaceChildren(...[...current].map(letter => {
    const tile = document.createElement('span');
    tile.className = 'tile';
    tile.textContent = letter;
    return tile;
  }));
  box.style.setProperty('--n', current.length);
  box.setAttribute('aria-label', current);
}

function setStatus(text) { $('turn').textContent = text; }
function setHeadline(text) { $('result').textContent = text; }
function setMessage(text) { $('msg').textContent = text; $('msg').classList.remove('prompt'); }

/** The score line: blank until there's a word in play (e.g. while picking your own opener), then "N" over "words · best B". */
function updateScoreLine() {
  const el = $('score');
  if (!used.length) { el.firstChild.textContent = ''; el.lastElementChild.textContent = ''; return; }
  const count = used.length - 1;   // the starter doesn't count as a word you played
  const best = Math.max(record.daily.best, record.other.best);
  el.firstChild.textContent = count;
  el.lastElementChild.textContent = best ? `words · best ${best}` : 'words';
}

function addToHistory(word) {
  const chip = document.createElement('span');
  chip.className = 'chip you';
  chip.textContent = word;
  $('history').appendChild(chip);
}

function makeButton(label, onClick, secondary = false) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.className = 'inline-btn' + (secondary ? ' alt' : '');
  b.addEventListener('click', onClick);
  return b;
}

/** Show a message in the message line, with its buttons on their own row underneath. */
function askInMessageLine(text, ...buttons) {
  const line = $('msg');
  line.innerHTML = '';
  const label = document.createElement('div');
  label.className = 'msg-text';
  label.textContent = text;
  const actions = document.createElement('div');
  actions.className = 'msg-actions';
  actions.append(...buttons);
  line.append(label, actions);
}

function setPlayerControls(enabled) {
  $('input').disabled = !enabled;
  $('go').disabled = !enabled;
  $('giveup').disabled = !enabled;
  if (enabled) $('input').value = '';
}

// A good opener has room to grow: a few moves of its own, not a near-instant dead end.
function isGoodStarter(word) {
  const moves = legalMoves(word, [word]);
  return moves.length >= MIN_STARTER_MOVES;
}

let starterPool = null;
function randomStarter() {
  if (!starterPool) starterPool = [...VOCAB.easy].filter(w => w.length === 3 && isGoodStarter(w));
  return starterPool[Math.floor(Math.random() * starterPool.length)];
}

function whyBadOpening(word) {
  if (!/^[a-z]+$/.test(word)) return 'Letters only, please.';
  if (word.length !== 3) return 'Start with a 3-letter word.';
  if (BANNED.has(word)) return `"${word}" isn't allowed (a name, place, brand or abbreviation).`;
  if (!ALL.has(word)) return `"${word}" isn't in my dictionary.`;
  return null;
}

// Picking your own starting word only makes sense for a random game: the daily word is the same for everyone.
const chooseOwnStarter = () => document.querySelector('input[name="starter"]:checked')?.value === 'me';
function updateStarterOption() {
  const unlocked = lastDailyPlayed() === dailyNumber();
  $('startersetting').hidden = !unlocked;
  if (!unlocked) document.querySelector('input[name="starter"][value="random"]').checked = true;
}

// ---------- The daily word ----------
// Same word, same calendar date, as the vs-computer game - but whether *this* mode's daily has been
// played today is tracked separately, under its own key.
const DAILY_KEY = 'wordchain.solo.dailyPlayed';
const DAILY_EPOCH = Date.UTC(2026, 11, 18);
let currentDaily = null;               // today's date label (e.g. '18 Dec') if this game opened with the daily word
let currentDailyDay = 0;

function dailyNumber(date = new Date()) {
  const midnight = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((midnight - DAILY_EPOCH) / 86400000) + 1;
}
const dailyLabel = (date = new Date()) => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
function dayOfYearIndex(date) {
  return Math.round((Date.UTC(2024, date.getMonth(), date.getDate()) - Date.UTC(2024, 0, 1)) / 86400000);
}
const dailyWord = (date = new Date()) => DAILY_WORDS[dayOfYearIndex(date)];

let dailyPlayedInMemory = 0;
function lastDailyPlayed() {
  try { return Math.max(+localStorage.getItem(DAILY_KEY) || 0, dailyPlayedInMemory); } catch (e) { return dailyPlayedInMemory; }
}
function markDailyPlayed(day) {
  dailyPlayedInMemory = Math.max(dailyPlayedInMemory, day);
  try { localStorage.setItem(DAILY_KEY, String(day)); } catch (e) { /* private mode: it will offer the daily word again */ }
  updateStarterOption();
}

// ---------- Record ----------
const STATS_KEY = 'wordchain.solo.record';
const emptyBook = () => ({ games: 0, totalWords: 0, best: 0 });
let record = { daily: emptyBook(), other: emptyBook() };

function loadRecord() {
  try {
    const saved = JSON.parse(localStorage.getItem(STATS_KEY));
    if (saved) record = { daily: { ...emptyBook(), ...saved.daily }, other: { ...emptyBook(), ...saved.other } };
  } catch (e) { /* ignore, start fresh */ }
}
function saveRecord() {
  try { localStorage.setItem(STATS_KEY, JSON.stringify(record)); } catch (e) { /* private mode: not saved */ }
}

const allGames = () => ({
  games: record.daily.games + record.other.games,
  totalWords: record.daily.totalWords + record.other.totalWords,
  best: Math.max(record.daily.best, record.other.best),
});

function recordResult(score) {
  const book = record[currentDaily ? 'daily' : 'other'];
  book.games++;
  book.totalWords += score;
  if (score > book.best) book.best = score;
  saveRecord();
  renderRecord();
}

/** Bump this game's book's best the moment you beat it, rather than waiting for the game to end. */
function liveUpdateBest(score) {
  const book = record[currentDaily ? 'daily' : 'other'];
  if (score > book.best) {
    book.best = score;
    saveRecord();
    renderRecord();
    updateScoreLine();
  }
}

function bookLine(book) {
  if (!book.games) return 'No games yet.';
  const avg = (book.totalWords / book.games).toFixed(1);
  return `Best: ${book.best} word${book.best === 1 ? '' : 's'} · ${book.games} game${book.games === 1 ? '' : 's'} played · avg ${avg}`;
}

function statRow(label, value) {
  const row = document.createElement('div');
  row.className = 'stat-row';
  const l = document.createElement('span');
  l.textContent = label;
  const v = document.createElement('span');
  v.textContent = value;
  row.append(l, v);
  return row;
}

function renderRecord() {
  const view = document.querySelector('input[name="recordview"]:checked').value;
  const book = view === 'daily' ? record.daily : allGames();
  if (!book.games) {
    $('recordrows').replaceChildren(statRow('Games played', '0'));
  } else {
    const avg = (book.totalWords / book.games).toFixed(1);
    $('recordrows').replaceChildren(
      statRow('Best', `${book.best} word${book.best === 1 ? '' : 's'}`),
      statRow('Games played', String(book.games)),
      statRow('Average', avg),
    );
  }
  renderFunStats();
}

function renderFunStats() {
  const lines = funStatsLines();
  $('funstats').hidden = !lines.length;
  $('funstats').replaceChildren(...lines.map(text => {
    const div = document.createElement('div');
    div.textContent = text;
    return div;
  }));
}

function resetRecord() {
  if (!confirm('Reset your solo record? This can\'t be undone.')) return;
  record = { daily: emptyBook(), other: emptyBook() };
  saveRecord();
  resetFunStats();
  renderRecord();
  updateScoreLine();
}

// ---------- Game flow ----------
function newGame(daily = false) {
  updateStarterOption();
  const playerPicks = !daily && chooseOwnStarter();
  if (daily) {
    current = dailyWord();
    currentDaily = dailyLabel();
    currentDailyDay = dailyNumber();
  } else {
    current = playerPicks ? '' : randomStarter();
    currentDaily = null;
    currentDailyDay = 0;
  }
  used = playerPicks ? [] : [current];
  gameOver = false;
  gameTouched = false;
  lastResult = null;
  playerRarenesses = [];
  startingBest = (currentDaily ? record.daily : record.other).best;
  clearTimeout(revealTimer);
  revealTimer = null;
  $('history').innerHTML = '';
  if (!playerPicks) addToHistory(current);
  setHeadline('');
  $('share').hidden = true;
  setMessage('');
  updateScoreLine();
  setCurrentWord();
  $('input').placeholder = playerPicks ? 'any 3-letter word' : 'your word';
  setStatus(playerPicks ? 'Pick any 3-letter word to start.' : currentDaily ? `Today's word: the same start for everyone.` : '');
  setPlayerControls(true);
  $('input').focus();
  if (!playerPicks) startClock();         // the timer only runs once there is a word to answer
}

function endGame(reason, ending) {
  gameOver = true;
  stopClock();
  clearTimeout(revealTimer);
  revealTimer = null;
  setPlayerControls(false);
  const score = used.length - 1;
  const isBest = score > startingBest;
  recordResult(score);
  setStatus(reason);
  setHeadline(`🧠 ${score === 1 ? '1 word' : score + ' words'}${isBest ? ' - new best!' : ''}`);
  if (ending === 'trapped') sadShake();
  if (playerRarenesses.length) {
    const avg = Math.round(playerRarenesses.reduce((a, b) => a + b, 0) / playerRarenesses.length);
    noteGameAvgRareness(avg);
  }
  updateScoreLine();
  showShare(score, ending, isBest);
}

function playWord(word) {
  if (currentDaily) markDailyPlayed(currentDailyDay);
  gameTouched = true;
  stopClock();
  current = word;
  used.push(word);
  addToHistory(word);
  setCurrentWord();
  updateScoreLine();
  $('input').value = '';
  liveUpdateBest(used.length - 1);
  const wordRareness = noteWordPlayed(word);
  playerRarenesses.push(wordRareness);
  if (isWowWorthy(word)) wowReaction(word, wordRareness);
  if (!legalMoves(current, used).length) {
    // Don't reveal it the instant it happens: let the board sit live for a beat, as if a move might still turn up.
    setStatus('Keep going!');
    startClock();
    revealTimer = setTimeout(() => {
      revealTimer = null;
      endGame(`You're stuck: nothing follows "${word}".`, 'trapped');
    }, STUCK_REVEAL_MS);
    return;
  }
  setStatus('Keep going!');
  startClock();
}

function submitWord(event) {
  event.preventDefault();
  if (gameOver) return;
  const word = $('input').value.trim().toLowerCase();
  if (!used.length) {                                   // opening word chosen by the player
    const problem = whyBadOpening(word);
    if (problem) { setMessage(problem); return; }
    $('input').placeholder = 'your word';
    setMessage('');
    playWord(word);
    return;
  }
  const problem = whyIllegal(current, word, used);
  if (problem) { setMessage(problem); return; }

  const related = used.find(u => possiblySameStem(u, word));
  if (!related) { setMessage(''); playWord(word); return; }

  const verdict = sameStem(related, word) ? 'shares a stem with' : 'might share a stem with';
  askInMessageLine(`⚠ "${word}" ${verdict} "${related}", which was already played.`,
    makeButton('Play it anyway', () => { if (!gameOver) { setMessage(''); playWord(word); } }),
    makeButton('Pick another', () => { setMessage(''); $('input').select(); $('input').focus(); }, true));
}

function giveUp() {
  if (gameOver) return;
  if (!used.length) { setMessage('Type any 3-letter word to get things started.'); return; }
  if (currentDaily) markDailyPlayed(currentDailyDay);
  const message = couldHavePlayed(current, used);
  const ending = message.startsWith('You could have played') ? 'gaveup' : 'trapped';
  endGame(message, ending);
}

// ---------- Sharing ----------
const LOSS_ICON = { trapped: '🧱', gaveup: '🏳️' };

function showShare(score, ending, isBest) {
  lastResult = { score, ending, isBest, daily: currentDaily };
  $('share').hidden = false;
  updateSharePreview();
}

function buildShareText(includeWords) {
  const { score, ending, isBest, daily } = lastResult;
  const words = score === 1 ? '1 word' : `${score} words`;
  const icon = LOSS_ICON[ending] || '🧱';
  const headline = `🧠 ${words}${isBest ? ' - new best!' : ''} ${icon}`;
  const lines = [daily ? `Word Chain Solo, daily word (${daily})` : 'Word Chain Solo', headline];
  if (includeWords) {
    const flow = [...document.querySelectorAll('#history .chip')].map(c => c.textContent);
    flow.push(icon);
    lines.push(flow.join(' → '));
  }
  lines.push('', 'Can you beat it? ' + SHARE_URL);
  return lines.join('\n');
}

function buildRecordShareText() {
  const lines = ['Word Chain Solo: my record', `Daily word: ${bookLine(record.daily)}`, `All games: ${bookLine(allGames())}`];
  lines.push(...funStatsLines());
  lines.push('', 'Can you beat it? ' + SHARE_URL);
  return lines.join('\n');
}

function updateSharePreview() {
  if (lastResult) $('sharepreview').textContent = buildShareText($('sharewords').checked);
}

async function sendShare(text, button, idleLabel, fallback) {
  const done = label => { button.textContent = label; setTimeout(() => { button.textContent = idleLabel; }, 2000); };
  try {
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ text });
    } else {
      await navigator.clipboard.writeText(text);
      done('Copied!');
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
    fallback.textContent = text;
    fallback.hidden = false;
    window.getSelection().selectAllChildren(fallback);
    done('Now copy the text');
  }
}

const shareResult = () => sendShare(buildShareText($('sharewords').checked), $('sharebtn'), 'Share result', $('sharepreview'));
const shareRecord = () => sendShare(buildRecordShareText(), $('sharerecord'), 'Share record', $('recordsharetext'));

$('form').addEventListener('submit', submitWord);
$('giveup').addEventListener('click', giveUp);
$('newgame').addEventListener('click', () => newGame(false));
$('sharewords').addEventListener('change', updateSharePreview);
$('sharebtn').addEventListener('click', shareResult);
$('sharerecord').addEventListener('click', shareRecord);
$('resetstats').addEventListener('click', resetRecord);
document.querySelectorAll('input[name="recordview"]').forEach(r => r.addEventListener('change', renderRecord));
$('timelimit').addEventListener('input', showTimeLimit);
document.querySelectorAll('input[name="starter"]').forEach(r => r.addEventListener('change', () => {
  // Nothing played yet this game? Switch the board over right away, instead of waiting for "New game".
  if (!currentDaily && !gameTouched && !gameOver) newGame(false);
}));

loadRecord();
renderRecord();
showTimeLimit();
newGame(lastDailyPlayed() < dailyNumber());
