# Word Chain

Add a letter or change a letter to make a new word. Last one standing wins.
Play against the computer in your browser: open `index.html` (or the GitHub Pages site).

- No repeated words, and no word sharing a stem with one already played (walk / walked).
  Words that only *might* share a stem (guilt / guilty) give a warning you can ignore.
- Four difficulty levels (Easy, Medium, Hard, Impossible), an optional turn timer,
  and "I'm stuck" hints. If the computer runs out of words you can keep playing on a harder level.

## How it works
- `data/esdb.js`: the dictionary (what counts as a real word). British spellings by size tier,
  plus American spellings you may type but the computer never plays.
- `data/common.js`: the most frequent English words, used to decide which level a word belongs to.
- `data/proper.js`: a hand-made block-list of names, places, brands and abbreviations.
- `js/`: dictionary and levels, stem rules, move rules, hints, the computer player, and game flow.

## Credits and licences
- Word list: the [English Speller Database](https://wordlist.aspell.net) (ESDB, formerly SCOWL) by Kevin Atkinson.
  Free to use and distribute provided its copyright notice is kept: see `data/ESDB-COPYRIGHT.txt`.
- Word frequencies: the Kaggle "English Word Frequency" dataset (`unigram_freq.csv`).
