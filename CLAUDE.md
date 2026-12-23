# Working on this fork

This file, `TODO.md` and `tools/` live only on the `claude/tooling` branch. They must never appear in a PR.

## Flow for each change
1. Discuss the scope together and agree on it before writing code. Question anything that doesn't make sense.
2. Implement on its own branch, iterating together with screenshots.
3. Open a PR into **this fork's** `main` for detailed human review.
4. The human opens the upstream PR and handles all communication there. Never do this step or offer to, and
   push back if asked to: contributions upstream are human to human.
5. Update `TODO.md`, then move on to the next idea.

## Keep it small
We are guests in this project. No drive-by refactors, redesigns, new dependencies, build steps or reformatting.
Prefer the smallest diff in the existing style, even where that means repeating a little code.
Raise tempting clean-ups in chat instead. Keep commit messages and PR descriptions to a few plain sentences:
commits travel upstream too.

## Branches
Keep the main folder on `claude/tooling`; put each change in a worktree cut from `main`:

    git fetch origin main
    git worktree add --no-track -b claude/<topic> worktrees/<topic> origin/main

## Visual testing

    node tools/shoot.js screenshots/before                       # this branch (same site code as main when it was cut)
    node tools/shoot.js screenshots/after worktrees/<topic>      # the change
    node tools/shoot.js screenshots/after worktrees/<topic> solo # only scenes whose name contains "solo"

Needs Playwright with Chromium. Look at the images: "ok" only means no errors or overflow. Add a scene when a
change introduces a new state. Chromium only, so Safari and real phone keyboards need checking by hand.
The script blocks GoatCounter; never let testing count as visits to the real site.

## Playable previews

A private artifact lets the human try a change on any device before the PR:

    python3 tools/preview.py worktrees/<topic> screenshots/preview-<topic> "<what is being tried out>"

1. Commit first: the script copies the last commit. It strips GoatCounter and the search tags; never publish the raw branch.
2. Publish every file it lists, at the same paths, with the artifacts `publish_files` tool (read its `pages` guide
   first). Keep `data/ESDB-COPYRIGHT.txt`: the word list's licence needs it. To update a preview, republish to the same artifact.
3. Artifacts start private. Don't put their links in this public repo.
4. Say what can't be tested there: the phone share sheet and "Reset record" (`confirm()`) are blocked.
   Links between the two modes haven't been confirmed to work in the viewer.

## The code
- Plain HTML/CSS/JS, no build. Scripts share globals, so load order in the HTML matters.
- `js/` is shared, except `js/game.js` and `js/ai.js` (vs computer). Solo is `solo.html` + `solo.js`.
- The modes duplicate timer, streak, sharing, confetti and daily-word code: check whether a change is needed in both.
- Bump the `?v=` number in both HTML files for every script or stylesheet changed.
- `DAILY_WORDS` is frozen: never edit or reorder it.
- Records live in players' localStorage: changes to the format must keep reading old saves.
- Comments explain why, in plain English. British spelling.
