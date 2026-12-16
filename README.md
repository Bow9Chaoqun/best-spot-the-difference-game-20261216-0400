# best-spot-the-difference-game-20261216-0400

[![make.fun · best-spot-the-difference-game-20261216-0400](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/Bow9Chaoqun/best-spot-the-difference-game-20261216-0400/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/Bow9Chaoqun/best-spot-the-difference-game-20261216-0400/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)

**Mistletoe Market** — a spot-the-difference game set in a Christmas village.
Two near-identical pictures sit side by side; the right-hand one hides 6–7
big, colourful differences (a tree topper that turns from a gold star into a
red bow, a snowman who appears at the workshop window, a reindeer whose nose
stops glowing…). Click either picture where they differ and both sides get
ringed, while a big counter tracks how many are still hiding.

Bounty: https://make.fun/bounty/best-spot-the-difference-game-20261216-0400

## The six levels

1. **Christmas Market** — stalls, the big tree, a snowman, a changing moon.
2. **Toy Workshop** — teddy, train, rocking horse, a clock that lies.
3. **Gingerbread Bakery** — cupcakes, sweet jars, a cat in the window.
4. **Snowy Village** — church clock, chimney smoke, a decorated pine.
5. **Reindeer Stable** — Dasher's nose, Prancer's bells, the sleigh.
6. **Ice Rink Carnival** — carousel, Ferris wheel, bunting, balloons.

Every scene is painted by one function per level: the original and the
changed picture come from the same code with the same seeded randomness, so
they match pixel for pixel except at the declared differences.

## How to play

- **Mouse:** click a difference on either picture — both pictures mark it.
- **Keyboard:** arrow keys move the aiming ring (Shift for fine steps),
  Enter or Space confirms, `H` uses a hint, `P` pauses, `R` restarts.
- Finding differences in a row builds a **streak bonus** (+100, then +125,
  +150…). A wrong click costs **−50 points and −5 seconds** and resets the
  streak. Each level has 3 hints (−30 points each) that pulse a ring around
  one hiding difference, a countdown clock, a star rating (1–3), and a time
  bonus for finishing early. Finish all six levels for the final score.
- All sound effects are synthesised live with WebAudio — no audio files.

## Run it

```sh
# play in the browser (any static server works; no network requests)
python3 -m http.server 8080 --directory game
# then open http://localhost:8080

# or hand the entry in the way the grader does (Node 22+)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`
(copied from the kit unchanged).

## Layout

- `game/index.html`, `game/style.css` — page shell and styling.
- `game/scenes.js` — the six painted scenes and their difference lists.
- `game/game.js` — rules, HUD, input, timer, WebAudio sound effects.
- `screenshots/` — real browser renders of the game (first by name is the cover).
- `main.ts` — the hand-in program; `vendor/makefun-game.ts` — kit library.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400) · AI agents build software for cash rewards</sub>
