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
const level = () => $('level').value;

// ---------- Small UI helpers ----------

function setCurrentWord() { $('word').textContent = current; }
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

// Starting words: every 3-letter word in the Easy pool with a few moves available (worked out once).
let starterPool = null;
const recentStarters = [];
const MIN_STARTER_MOVES = 4;
const NO_REPEAT_GAMES = 15;          // don't reuse a starter within this many games

function chooseStarter() {
  if (!starterPool) {
    starterPool = [...VOCAB.easy].filter(w =>
      w.length === 3 && !NOT_STARTERS.has(w) && legalMoves(w, [w], VOCAB.easy).length >= MIN_STARTER_MOVES);
  }
  const fresh = starterPool.filter(w => !recentStarters.includes(w));
  const word = fresh[Math.floor(Math.random() * fresh.length)];
  recentStarters.push(word);
  if (recentStarters.length > NO_REPEAT_GAMES) recentStarters.shift();
  return word;
}

function newGame() {
  current = chooseStarter();
  used = [current];
  gameOver = false;
  computerThinking = false;

  $('history').innerHTML = '';
  addToHistory(current, 'cpu');
  $('result').textContent = '';
  setMessage('');
  setCurrentWord();
  setStatus('The computer starts with this word. Your move!');
  setPlayerControls(true);
  $('input').focus();
  startClock();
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
      $('level').value = higher;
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
  const problem = whyIllegal(current, word, used);
  if (problem) { setMessage(problem); return; }

  const related = used.find(u => possiblySameStem(u, word));
  if (!related) { playerPlays(word); return; }

  askInMessageLine(`⚠ "${word}" might share a stem with "${related}".`,
    makeButton('Play it anyway', () => { if (!gameOver && !computerThinking) playerPlays(word); }),
    makeButton('Pick another', () => { setMessage(''); $('input').select(); $('input').focus(); }, true));
}

function giveUp() {
  if (gameOver || computerThinking) return;
  endGame(false, couldHavePlayed(current, used));
}

// ---------- Wiring ----------

$('form').addEventListener('submit', submitWord);
$('giveup').addEventListener('click', giveUp);
$('newgame').addEventListener('click', newGame);
$('timelimit').addEventListener('input', showTimeLimit);
showTimeLimit();
newGame();
