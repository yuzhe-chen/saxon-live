# saxon-live
The pages Saxon Planner publishes on every update (planner/), the static game wrappers (g/), Krillion's game parts (krillion/), Farflung's daily puzzles (farflung/, refreshed by .github/workflows/farflung-days.yml) and the small original games. Kept small on purpose: jsDelivr refuses GitHub repos over 50 MB ("Package size exceeded the configured limit"), so a brand-new commit of a big repo can fail to load.
The big self-hosted games moved out on 2026-12-11, unchanged and with the same folder names, to yuzhe-chen/saxon-games-a (ssidle, edelweiss, rhythmism, hextris, g2048) and yuzhe-chen/saxon-games-b (ngon, adarkroom, jsracer, clumsy, wordl, blockhop). Older wrappers pinned to earlier commits of this repo still load them from those commits. Keep this repo under about 35 MB: put a new big game in a small repo of its own.

The planner (planner/) is not open source: all rights reserved, see LICENSE. Its builds are signed (planner/index.sig) and only run unchanged.
