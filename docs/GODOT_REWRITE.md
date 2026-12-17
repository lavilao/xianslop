# Godot 4 Rewrite — Status

**Status:** playable vertical slice implemented in `godot/` (Godot 4.8, GL Compatibility renderer,
GDScript). The original TypeScript/React prototype in `src/` remains in the repository for
reference; the Godot project is the rewrite requested by the user.

## What was ported (implemented and tested)

- **Deterministic world model** (`godot/scripts/world_data.gd`, port of `src/game/worldData.ts` and
  the math of `skyLifeData.ts`): five realms with the same Z ranges and atmospheres, winding
  `path_center_x`, `base_elevation_at_z`, `ground_height_at` (flanking ridges, side-trail carving,
  stage pads, Immortal island shelf, Xuan chasm), 9 spur trails, 15 vignette stage spots and pads,
  15 relic secrets with their inscriptions, 12 spirit updrafts, soul-stream waypoints, Cloud-Top
  Palace and sky-island specs, dragon route and Fenghuang perch/flight cycle, cultivation stages.
- **Pilgrim simulation** (`godot/scripts/sim_state.gd`, port of `src/game/simulation.ts`): walk,
  jump with coyote time and buffer, variable jump cut, Qi Glide, Wind Step dash, Spirit Pulse,
  updrafts, relic discovery by proximity or pulse, realm transition events, stage breakthroughs,
  corridor clamp, Immortal abyss rescue, Apex Altar victory. Pure logic — driven by the game loop
  and by headless tests.
- **Soul stream** (`godot/scripts/soul_stream.gd`): Catmull-Rom spline through the waypoints,
  glowing ribbon tube, 620 stream motes + 150 ambient motes + 160 pooled burst motes in one
  MultiMesh, expanding pulse ring, realm-coloured.
- **Sky life** (`godot/scripts/sky_life.gd`): Yunhe Long celestial dragon (CC0 dragon model, 72 m,
  rides the 150 s / 66 s aerial cycle with cloud-sea fade and a drifting pearl), Wutong Fenghuang
  (perch and flight loop, 104 s cycle, verlet-like plume trail), three spirit cranes, three
  underworld spirit koi, two astral koi, eighteen drifting wish lanterns. All motion is
  deterministic from elapsed time; visibility culling by viewer Z; nothing reacts to the player.
- **World presentation** (`godot/scripts/world_build.gd`, `shaders/`): procedural corridor terrain
  with realm-blended vertex colours; MultiMesh karst spires, far peaks, rocks, floating-void
  islands and five kinds of procedural tree; custom sky shader (gradient, sun, painted cloud
  decks, stars, celestial nebula); valley mist sheet; per-realm fog, ambient, sun colour and
  elevation blended across 38 m transition bands; glow, ACES tonemapping and grading.
- **Distant landmarks**: Cloud-Top Palace massif (48 m) with pagoda and halls, two light pillars,
  two waterfalls, and three drifting floating islands, at world-fixed (90.2, 40.0), clear of the
  road and all stages.
- **CC0 architecture and props** (20 models, see `godot/CREDITS.md`): paifang archways, village
  houses, lanterns, temple pavilion, garden pavilions, pagodas, Buddhist temple, palace halls,
  Forbidden City-style gate, Temple of Heaven, great-wall ruin, terracotta guardians, cherry
  grove. Placed as landmarks in each realm; distant props use visibility ranges.
- **Pilgrim**: procedural robed pilgrim with hood, sash and scroll bundle; camera-facing luminous
  scarf ribbon whose length grows with relics and cultivation stage.
- **HUD** (`godot/scripts/hud.gd`): title screen, realm name, cultivation stage, qi bar, relic
  counter, pilgrimage progress, realm banner, relic toast, breakthrough line, Chronicle journal,
  pause overlay, ascension overlay. Fonts: Cinzel + Ma Shan Zheng (SIL OFL).
- **Web build**: single-threaded Godot web export (about 30 MB pck) served from `build/web`.

## Verification

- `godot --headless --path godot --script res://tests/test_world.gd` — 335 checks, all pass.
- Web export boots in the browser, reaches the title screen, starts the pilgrimage, responds to
  realm shortcut keys, and the browser console stays clean.
- Visual check was done through screenshots of the web build (software-rendered browser): title
  screen, Mortal Valley spawn, Spiritual Mountain, Xuan Abyss, Immortal Cosmos, Divine Apex and
  the Cloud-Top Palace view. Frame rate in that software-rendered browser is low (about 1–2 fps);
  performance on hardware GPUs was not measured.

## Known limitations and differences from the TypeScript prototype

- **Fenghuang model**: no CC0 Fenghuang/firebird model was found; the Fenghuang uses the CC0
  peacock model tinted vermilion/gold with a glowing plume trail as an interim silhouette. A
  bespoke or better-fitting model is still wanted.
- **Not ported to Godot**: audio; villagers, preachers, shrine wheels, flute players, disciples,
  duels, ghost ferries and other staged vignette figures (the 15 stage pads still exist and are
  clear, but the figures are absent); the original HUD's display-range selector; save/persistence.
- **Dragon**: the model is a static sculpted mesh (with pearl and banked flight), not a
  segment-animated serpentine body like the TypeScript version.
- **Performance**: multi-thousand-triangle GLB props rely on visibility ranges; on modest hardware
  the prop count should be trimmed or LODs added. GPU frame rate was not measured.
- **Tests** cover deterministic world data, sky-life math, simulation rules and model presence;
  they are not full gameplay integration tests.
