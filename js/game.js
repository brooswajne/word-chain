'use strict';
/* Game flow and page wiring. */

const $ = id => document.getElementById(id);

// Words that are frequent online but make poor starting words.
const NOT_STARTERS = new Set(
  ('jan feb mar apr jun jul aug sep sept oct nov dec mon tue wed thu fri sat sun com net org inc est tel fax int ' +
   'dev vol min max mac las san tom lee sex gay ass non pre pro per via ads mrs sir lol god top log').split(' '));

const COMPUTER_DELAY_MS = 700;
const TIMER_STEP_SECONDS = 10;

let current;                       // the word in play
let used;                          // every word played so far
let gameOver = false;
let computerThinking = false;      // true while it's not the player's turn
// The difficulty slider holds an index into LEVELS.
const goesFirst = () => document.querySelector('input[name=first]:checked').value === 'me';
const level = () => LEVELS[+$('level').value].id;
const LEVEL_HINTS = {
  easy:   'Plays everyday words and rarely sets traps.',
  medium: 'Plays common words and sometimes boxes you in.',
  hard:   'A big vocabulary, and it often boxes you in.',
  expert: 'The biggest vocabulary, and it tries to box you in every time.',
};
function showLevel() {
  $('levellabel').textContent = levelName(level());
  $('levelhint').textContent = LEVEL_HINTS[level()];
}
function setLevel(id) {
  $('level').value = LEVELS.findIndex(l => l.id === id);
  showLevel();
}

// ---------- Small UI helpers ----------

function setCurrentWord() {
  const box = $('word');
  const shown = current || '???';                      // three blank tiles while the player is choosing the opening word
  box.replaceChildren(...[...shown].map(letter => {
    const tile = document.createElement('span');
    tile.className = current ? 'tile' : 'tile blank';
    tile.textContent = letter;
    return tile;
  }));
  box.style.setProperty('--n', shown.length);
  box.setAttribute('aria-label', current || 'no word yet');
}
function setStatus(text) { $('turn').textContent = text; }
function setMessage(text) { $('msg').textContent = text; }

function setPlayerControls(enabled) {
  $('input').disabled = !enabled;
  $('go').disabled = !enabled;
  $('giveup').disabled = !enabled;
  if (enabled) $('input').value = '';
}

function addToHistory(word, who) {            // who: 'you' | 'cpu'
  const chip = document.createElement('span');
  chip.className = 'chip ' + who;
  chip.textContent = word;
  $('history').appendChild(chip);
}

function makeButton(label, onClick, secondary = false) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.className = 'inline-btn' + (secondary ? ' alt' : '');
  b.onclick = onClick;
  return b;
}

/** Show a message in the message line followed by buttons. */
function askInMessageLine(text, ...buttons) {
  const line = $('msg');
  line.innerHTML = '';
  line.append(text + ' ', ...buttons);
}

// ---------- Turn timer ----------

let timerId = null;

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
      if (!gameOver && !computerThinking) endGame(false, "Time's up! " + couldHavePlayed(current, used));
    }
  };
  tick();
  timerId = setInterval(tick, 250);
}

// ---------- Game flow ----------

// Starting words: familiar 3-letter words that give the player room to play. Easy opens from the Easy list; the other
// levels open from a list drawn from the Hard dictionary but limited to familiar words (never obscure ones), whatever
// the level, so harder levels don't open with odd words. Worked out once per pool.
const starterPools = {};
const recentStarters = [];
const MIN_STARTER_MOVES = 3;          // enough moves of its own...
const MIN_FOLLOW_UP_MOVES = 5;        // ...or, with only 1-2 moves, enough moves between the words they lead to
const MAX_STARTER_RANK = 8000;        // Medium/Hard/Impossible starters must be at least this familiar (frequency rank)
const NO_REPEAT_GAMES = 15;           // don't reuse a starter within this many games

// Real words that make poor openers at every level: crude words, names, foreign words, Greek letters, abbreviations.
const ODD_STARTERS = new Set(
  ('mas ted cor pas sol dis kay ana sic dee hoc rem rex ben joe sim chi phi tit cum bot huh goo sis nil tor ole eff ' +
   'heh tau tao quo lex roc pow poe moi ish taj raj jin yin aha ooh nee dag dun mot hob ait aga rho doh fro koi wiz ' +
   'qua nix vim yum lux yep hep sax tho ifs fab').split(' '));

function isGoodStarter(word, vocab) {
  if (word.length !== 3 || NOT_STARTERS.has(word)) return false;
  const moves = legalMoves(word, [word], vocab);
  if (moves.length >= MIN_STARTER_MOVES) return true;
  if (!moves.length) return false;
  const followUps = new Set();
  for (const move of moves) for (const next of legalMoves(move, [word, move], vocab)) followUps.add(next);
  return followUps.size >= MIN_FOLLOW_UP_MOVES;
}

function buildStarterPool(levelId) {
  if (levelId === 'easy') return [...VOCAB.easy].filter(word => !ODD_STARTERS.has(word) && isGoodStarter(word, VOCAB.easy));
  return [...VOCAB.hard].filter(word =>
    !ODD_STARTERS.has(word) && commonness(word) <= MAX_STARTER_RANK && isGoodStarter(word, VOCAB.hard));
}

function chooseStarter(levelId) {
  const key = levelId === 'easy' ? 'easy' : 'other';
  if (!starterPools[key]) starterPools[key] = buildStarterPool(levelId);
  const pool = starterPools[key];
  const fresh = pool.filter(w => !recentStarters.includes(w));
  const choices = fresh.length ? fresh : pool;
  const word = choices[Math.floor(Math.random() * choices.length)];
  recentStarters.push(word);
  if (recentStarters.length > NO_REPEAT_GAMES) recentStarters.shift();
  return word;
}

function newGame() {
  const playerOpens = goesFirst();
  current = playerOpens ? '' : chooseStarter(level());
  used = playerOpens ? [] : [current];
  gameOver = false;
  computerThinking = false;

  $('history').innerHTML = '';
  if (!playerOpens) addToHistory(current, 'cpu');
  $('result').textContent = '';
  setMessage('');
  setCurrentWord();
  stopClock();
  $('input').placeholder = playerOpens ? 'any 3-letter word' : 'your word';
  setStatus(playerOpens ? 'You go first: type any 3-letter word to start.' : 'The computer starts with this word. Your move!');
  setPlayerControls(true);
  $('input').focus();
  if (!playerOpens) startClock();               // the timer only runs once there is a word to answer
}

function endGame(playerWon, reason) {
  gameOver = true;
  stopClock();
  setPlayerControls(false);
  $('result').textContent = playerWon ? '🎉 You win!' : '🤖 Computer wins!';
  $('result').style.color = playerWon ? 'var(--you)' : 'var(--cpu)';
  setStatus(reason);
}

function playMove(word, who) {
  current = word;
  used.push(word);
  addToHistory(word, who);
  setCurrentWord();
}

function playerPlays(word) {
  setMessage('');
  stopClock();
  playMove(word, 'you');
  if (!legalMoves(current, used).length) {
    endGame(true, `Nothing can follow "${current}". The computer is stuck!`);
    return;
  }
  computerTurn();
}

function computerTurn() {
  setStatus('Computer is thinking…');
  computerThinking = true;
  setPlayerControls(false);
  setTimeout(() => {
    const moves = computerMoves(current, used, level());
    if (!moves.length) { computerStuck(); return; }

    playMove(pickMove(moves, used, level()), 'cpu');
    computerThinking = false;
    if (!legalMoves(current, used).length) {
      endGame(false, `You're stuck: nothing follows "${current}".`);
      return;
    }
    setStatus('Your move!');
    setPlayerControls(true);
    $('input').focus();
    startClock();
  }, COMPUTER_DELAY_MS);
}

/** The computer has no move at this level: offer a bigger vocabulary, or take the win. */
function computerStuck() {
  const stuckMessage = `The computer is stuck after "${current}".`;
  const higher = nextLevelWithMoves(current, used, level());
  if (!higher) { endGame(true, stuckMessage); return; }

  setStatus(stuckMessage);
  askInMessageLine('You beat its vocabulary.',
    makeButton(`Keep playing on ${levelName(higher)}`, () => {
      if (gameOver) return;
      setMessage('');
      setLevel(higher);
      computerTurn();
    }),
    makeButton('Take the win', () => {
      if (gameOver) return;
      setMessage('');
      endGame(true, stuckMessage);
    }, true));
}

function submitWord(event) {
  event.preventDefault();
  if (gameOver || computerThinking) return;

  const word = $('input').value.trim().toLowerCase();
  if (!used.length) {                                   // opening word chosen by the player
    const problem = whyBadOpening(word);
    if (problem) { setMessage(problem); return; }
    $('input').placeholder = 'your word';
    playerPlays(word);
    return;
  }
  const problem = whyIllegal(current, word, used);
  if (problem) { setMessage(problem); return; }

  const related = used.find(u => possiblySameStem(u, word));
  if (!related) { playerPlays(word); return; }

  const verdict = sameStem(related, word) ? 'shares a stem with' : 'might share a stem with';
  askInMessageLine(`⚠ "${word}" ${verdict} "${related}", which was already played.`,
    makeButton('Play it anyway', () => { if (!gameOver && !computerThinking) playerPlays(word); }),
    makeButton('Pick another', () => { setMessage(''); $('input').select(); $('input').focus(); }, true));
}

/** Why `word` can't open the game, or null if it can: any allowed 3-letter word. */
function whyBadOpening(word) {
  if (!/^[a-z]+$/.test(word)) return 'Letters only, please.';
  if (word.length !== 3) return 'Start with a 3-letter word.';
  if (BANNED.has(word)) return `"${word}" isn't allowed (a name, place, brand or abbreviation).`;
  if (!ALL.has(word)) return `"${word}" isn't in my dictionary.`;
  return null;
}

function giveUp() {
  if (gameOver || computerThinking) return;
  if (!used.length) { setMessage('Type any 3-letter word to get things started.'); return; }
  endGame(false, couldHavePlayed(current, used));
}

// ---------- Wiring ----------

$('form').addEventListener('submit', submitWord);
$('giveup').addEventListener('click', giveUp);
$('newgame').addEventListener('click', newGame);
$('timelimit').addEventListener('input', showTimeLimit);
$('level').addEventListener('input', showLevel);
// Switching who goes first restarts the game if nobody has played yet; otherwise it applies to the next new game.
for (const radio of document.querySelectorAll('input[name=first]')) {
  radio.addEventListener('change', () => { if (used.length <= 1 && !computerThinking) newGame(); });
}
showTimeLimit();
showLevel();
// On small screens start with the rules folded away so the game is on screen.
if (window.matchMedia('(max-width: 600px)').matches) $('rules').open = false;
newGame();
