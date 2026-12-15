[![make.fun](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/pandyabtc-source/best-spot-the-difference-game-20261215-0400/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/pandyabtc-source/best-spot-the-difference-game-20261215-0400/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)

# Twin Lanterns — a spot-the-difference game

An original spot-the-difference game that plays offline in a desktop browser from its own files. Two postcard pictures hang side by side — an original and its twin — and somewhere between them a handful of details disagree: a lantern unlit, a boat's sail striped, a snowman vanished. Ring every difference before the lantern clock burns down.

- **Six scenes, rising sneakiness**: Aurora Harbor, Lantern Market, Pine Camp, Observatory Hill, Bloom Garden and Midnight Station. Each is denser than the last (26 to 54 painted objects), hides more differences (5 to 10), and shifts from loud tricks — vanishings, resizes — to subtle ones: a recolored gift, a flipped signpost, a nudged mushroom.
- **A hunt with pressure**: finds ring both panels with a sparkle burst and climb a combo ladder (each streak find pays more and chimes higher); wrong clicks burn five seconds and break the combo; the clock bar reddens and ticks through the last ten seconds. Two hint lanterns per scene pulse around one unfound difference for a 100-point toll.
- **Fair by construction**: scenes are generated from a seed with difference sites kept apart and hit rings sized to each object, so every difference is findable and every level reproducible. Clearing a scene banks a time bonus; running out of time rings the missed differences in red so you can study them before retrying. Finish all six for a grade from C to S.
- **Play**: click either picture to mark a difference, or use the keyboard magnifier (arrows/WASD move, Tab switches picture, Enter/Space marks). H hint, P pause, R restart scene, M mute. Synthesized WebAudio sound, all art drawn in code — zero network requests.

## Hand-in

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library. All art, sounds and names are original; no borrowed assets, no borrowed code, no network requests. Serve locally with `node serve.ts`, then open http://localhost:8080.
