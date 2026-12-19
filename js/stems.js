'use strict';
/*
 * "Same stem" rules.
 *
 *   sameStem(a, b)          -> true for clear-cut forms of one word (walk/walked/walking, cat/cats,
 *                              ran/run). These are BANNED.
 *   possiblySameStem(a, b)  -> true for anything that looks related (guilt/guilty, act/action).
 *                              These only trigger a WARNING; the player may still play the word.
 */

// Irregular forms, one family per group.
const IRREGULAR = (
  'run ran runs running|go went gone goes going|be was were been being|eat ate eaten eats eating|' +
  'see saw seen sees seeing|take took taken takes taking|give gave given gives giving|' +
  'know knew known knows knowing|grow grew grown grows growing|throw threw thrown throws throwing|' +
  'draw drew drawn draws drawing|fly flew flown flies flying|swim swam swum swims swimming|' +
  'sing sang sung sings singing|drink drank drunk drinks drinking|begin began begun begins beginning|' +
  'write wrote written writes writing|ride rode ridden rides riding|rise rose risen rises rising|' +
  'speak spoke spoken speaks speaking|break broke broken breaks breaking|choose chose chosen chooses choosing|' +
  'steal stole stolen steals stealing|wear wore worn wears wearing|tear tore torn tears tearing|' +
  'swear swore sworn swears swearing|freeze froze frozen freezes freezing|drive drove driven drives driving|' +
  'bite bit bitten bites biting|hide hid hidden hides hiding|forget forgot forgotten forgets forgetting|' +
  'get got gotten gets getting|sit sat sits sitting|stand stood stands standing|find found finds finding|' +
  'bind bound binds binding|wind wound winds winding|buy bought buys buying|bring brought brings bringing|' +
  'think thought thinks thinking|catch caught catches catching|teach taught teaches teaching|' +
  'fight fought fights fighting|seek sought seeks seeking|sell sold sells selling|tell told tells telling|' +
  'hold held holds holding|keep kept keeps keeping|sleep slept sleeps sleeping|sweep swept sweeps sweeping|' +
  'feel felt feels feeling|leave left leaves leaving|lose lost loses losing|mean meant means meaning|' +
  'meet met meets meeting|send sent sends sending|spend spent spends spending|build built builds building|' +
  'lend lent lends lending|bend bent bends bending|have had has having|do did does done doing|' +
  'say said says saying|make made makes making|come came comes coming|become became becomes becoming|' +
  'sink sank sunk sinks sinking|ring rang rung rings ringing|spring sprang sprung springs springing|' +
  'shrink shrank shrunk shrinks shrinking|stick stuck sticks sticking|strike struck strikes striking|' +
  'dig dug digs digging|hang hung hangs hanging|shine shone shines shining|lead led leads leading|' +
  'read reads reading|spoil spoils spoiled spoilt spoiling|learn learns learned learnt learning|' +
  'burn burns burned burnt burning|dream dreams dreamed dreamt dreaming|spell spells spelled spelt spelling|' +
  'smell smells smelled smelt smelling|spill spills spilled spilt spilling|leap leaps leaped leapt leaping|' +
  'kneel kneels kneeled knelt kneeling|deal deals dealt dealing|dwell dwells dwelled dwelt dwelling|' +
  'lean leans leaned leant leaning|bless blesses blessed blest blessing|dip dips dipped dipt dipping|' +
  'hear hears heard hearing|pay pays paid paying|lay lays laid laying|flee flees fled fleeing|' +
  'slide slides slid sliding|shoot shoots shot shooting|light lights lit lighting|bleed bleeds bled bleeding|' +
  'breed breeds bred breeding|feed feeds fed feeding|speed speeds sped speeding|weep weeps wept weeping|' +
  'creep creeps crept creeping|swing swings swung swinging|sting stings stung stinging|cling clings clung clinging|' +
  'fling flings flung flinging|wring wrings wrung wringing|string strings strung stringing|' +
  'win wins won winning|spin spins spun spinning|spit spits spat spitting|' +
  'wake wakes woke woken waking|shake shakes shook shaken shaking|forgive forgives forgave forgiven forgiving|' +
  'fall falls fell fallen falling|blow blows blew blown blowing|beat beats beaten beating|' +
  'tread treads trod trodden treading|weave weaves wove woven weaving|arise arises arose arisen arising|' +
  'awake awakes awoke awoken awaking|slay slays slew slain slaying|stride strides strode stridden striding|' +
  'mouse mice|man men|woman women|child children|foot feet|tooth teeth|goose geese|wife wives|' +
  'knife knives|leaf leaves|wolf wolves|good better best|bad worse worst'
).split('|').map(group => group.split(' '));

// word -> indexes of the irregular families it belongs to
const IRREGULAR_FAMILY = new Map();
IRREGULAR.forEach((group, i) => group.forEach(w => {
  if (!IRREGULAR_FAMILY.has(w)) IRREGULAR_FAMILY.set(w, []);
  IRREGULAR_FAMILY.get(w).push(i);
}));

const shareIrregularFamily = (a, b) => {
  const fa = IRREGULAR_FAMILY.get(a), fb = IRREGULAR_FAMILY.get(b);
  return !!(fa && fb && fa.some(i => fb.includes(i)));
};
// Three-letter verbs ending in "e" whose -ed / -ing forms drop it (aged, using, died).
const SHORT_E_VERBS = new Set(('age use owe axe ace ice eye awe ape ire die lie tie pie vie dye rue cue due hue sue ' +
  'hoe toe woe doe ode oke ore ooze').split(' '));
const overlaps = (setA, setB) => [...setA].some(x => setB.has(x));
const hasDoubledEnd = s => s.length > 3 && s.at(-1) === s.at(-2);

/**
 * Possible base forms of a word, including the word itself.
 * Strict mode (default) only trusts bases that are COMMON words; loose mode checks the whole dictionary
 * and also strips -er / -ly and any -es.
 */
function stemCandidates(w, dict = COMMON_SET, loose = false) {
  const out = new Set([w]);
  const add = base => { if (base.length >= 3 && dict.has(base)) out.add(base); };
  const addVerbBase = base => {                       // hated -> hate, stopped -> stop
    // A very short stripped base only gets its "e" back for genuine short verbs: aged -> age, but NOT shed -> she.
    const withE = base + 'e';
    const eAllowed = base.length >= 3 || SHORT_E_VERBS.has(withE);
    add(eAllowed && dict.has(withE) ? withE : base);
    if (hasDoubledEnd(base)) add(base.slice(0, -1));
  };

  if (w.endsWith('ies')) add(w.slice(0, -3) + 'y');
  if (w.endsWith('es')) {
    const base = w.slice(0, -2);
    // -es is its own ending only after s/x/z/ch/sh/o (boxes, wishes): "tones" is tone + s, not ton + es
    if (loose || /(s|x|z|ch|sh|o)$/.test(base)) add(base);
  }
  if (w.endsWith('s') && !w.endsWith('ss')) add(w.slice(0, -1));
  if (w.endsWith('ed')) addVerbBase(w.slice(0, -2));
  if (w.endsWith('ing')) addVerbBase(w.slice(0, -3));
  if (loose) {
    if (w.endsWith('er')) {
      const base = w.slice(0, -2);                   // runner -> run (doubled letter stripped), baker -> bake
      add(base);
      add(base + 'e');
      if (hasDoubledEnd(base)) add(base.slice(0, -1));
    }
    if (w.endsWith('ly')) add(w.slice(0, -2));
  }
  return out;
}

/** BAN: clear-cut forms of the same word. */
function sameStem(a, b) {
  if (a === b || shareIrregularFamily(a, b)) return true;
  return overlaps(stemCandidates(a), stemCandidates(b));
}

// ---------- Looser matches (warning only) ----------
const LOOSE_SUFFIXES = ['y', 'ily', 'ier', 'iest', 'ness', 'ment', 'ful', 'less', 'ish', 'able', 'est', 'ion', 'ation', 'al', 'en', 'ive', 'ous'];

function looseCandidates(w) {
  const out = new Set(stemCandidates(w, ALL, true));
  for (const suffix of LOOSE_SUFFIXES) {
    if (!w.endsWith(suffix) || w.length - suffix.length < 3) continue;
    const base = w.slice(0, -suffix.length);
    const add = x => { if (x.length >= 3 && x !== w && ALL.has(x)) out.add(x); };
    add(base);
    add(base + 'e');
    if (base.length > 2 && base.at(-1) === base.at(-2)) add(base.slice(0, -1));   // sunny -> sun
    if (suffix.startsWith('i')) add(base + 'y');                                  // happily -> happy
  }
  return out;
}

/** WARN: anything that might share a stem (includes everything sameStem catches). */
function possiblySameStem(a, b) {
  if (sameStem(a, b)) return true;
  if (overlaps(looseCandidates(a), looseCandidates(b))) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];                  // act / action
  const extra = long.length - short.length;
  return short.length >= 4 && long.startsWith(short) && extra >= 2 && extra <= 5;
}
