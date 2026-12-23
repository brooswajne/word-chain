# Ideas

Rough list; each is scoped together before any code is written. One idea = one small PR (or several).
The notes are observations from the code, not decisions.

## In progress
- [ ] Share button can include first / last / all words: `claude/share-words`, reviewed on the fork (#1), PR open upstream.
      Until it is merged, other branches cut from `main` don't have it and will clash on the `?v=` numbers.

## Next
- [ ] Daily puzzle remains even when completed
      - Now: the daily word counts as used from the first move (`markDailyPlayed`), and the game in play isn't saved,
        so a refresh loses it. Both modes.
      - To settle: restore a half-played game, show the finished one again, or both?
- [ ] Visually highlight the changed / added letter in each link in the chain
      - Now: chips in "Words so far" are plain text (`addToHistory`, both modes). No saved data involved.
      - To settle: chips only, or the big tiles too? Repeated letters are ambiguous (`but` to `butt`: which t?).
- [ ] Stats track "carried over" wins separately
      - Now: one word can win several levels at once (`alsoBeaten`), and "Keep playing" adds more wins from the same game.
        Each counts as an ordinary win. Vs computer only.
      - To settle: what counts as carried over? Old saves can't be split after the fact.
- [ ] More detailed stats for rarest / longest word
      - Now: only the single best of each is kept, per mode (`js/funstats.js`), with no date or history.
      - To settle: what detail is wanted? Anything new starts from the day it ships.

## Later
- [ ] Design tweaks (only after the feature changes)
