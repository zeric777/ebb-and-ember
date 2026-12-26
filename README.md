# Ebb & Ember

[![Best open world game](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![Rank](https://make.fun/badge/best-open-world-game-20261224-0000/zeric777/ebb-and-ember/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard)
[![Reward](https://make.fun/badge/best-open-world-game-20261224-0000/zeric777/ebb-and-ember/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

![Sailing the Sandpiper along a sandbank to Rustwood, the sea on both sides](screenshots/1-crossing-the-sandbank.jpg)

An open world game for a desktop browser. Six of the seven beacons of a tidal archipelago have gone
dark. You are Wick, a lamplighter: carry a burning ember from lit lamps to cold ones, on foot or in
the Sandpiper, a sail-cart that rolls on sand and floats on water.

- **The sea is the lock on every door.** At the ebb, sandbanks surface and join the islands. At the
  flood they drown and you sail over them. The laid course reroutes as banks come and go, and the task
  panel says how long the road ahead stays dry, or how long to wait for it.
- **The ember burns down.** Running and spray burn it faster; deep water puts it out. Waylamps you
  light on the way become refuges, and oil is short, so where you light them is your road network.
- **Each beacon teaches something**: a broader sail, longer-burning oil, a gliding cloak, a bell that
  turns the tide, nailed boots, a star chart.
- **Watch the people of the tide line.** Cocklers walk out as the banks dry and hurry home before the
  flood, so where they stand tells you if a road is safe. Talk to them; each has a flask of oil to spare.
- **Look up.** Gulls circle over every hidden tide glass. Some lie in wrecks only the ebb uncovers. The
  panel keeps count of the shores, waylamps, wrecks and glass you have found.

## Play

```
node serve.ts
```

Open <http://localhost:8080> in Chrome. Node 22.18 or later. No install, no build, no network.

| Key | |
| --- | --- |
| W A S D, mouse | walk or steer, look |
| Shift, Space | run, jump (hold in the air to glide once you have the cloak) |
| E | light, talk, board, step down |
| R | whistle for the cart |
| M | chart: choose a light, drop pins |
| T | ring the tide bell, once you have it |
| N, Esc | sound, rest |

## How it is made

Everything is code: the WebGL 2 renderer, terrain, models, sounds and music are written for this game,
with no libraries and no asset files. `game/src/world` raises the islands, `game/src/play` holds the
rules, `game/src/engine` draws, `game/src/ui` is the overlay and the chart, `game/src/audio` the sound.

`tools/` holds the checks: `drive-test.mjs` drives the cart along every road and course,
`shore-test.mjs` runs two tides over the cocklers, birds and skiffs,
`play-test.mjs journey|lights|skills|pace` plays with real key presses in headless Chrome, and
`shoot.mjs` takes the screenshots from the running game.

MIT licensed.
