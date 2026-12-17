# Soulstream: Five Realms — Godot 4 project

This folder contains the Godot 4.8 rewrite of Soulstream: Five Realms. It ports the world model,
movement simulation, soul stream, sky life and five-realm progression from the original
TypeScript prototype into GDScript, and adds CC0 architecture, creature and prop models for the
look and ambient of the world.

## Run

Requires Godot 4.8 (standard build, GL Compatibility renderer).

```bash
# Desktop play
godot --path godot

# Headless checks (no display needed)
godot --headless --path godot --script res://tests/test_world.gd     # invariant tests
godot --headless --path godot --import                                # import assets
godot --headless --path godot --export-release "Web" ../build/web/index.html
bash scripts/build_web.sh                                             # tests + export
python3 -m http.server 3000 --directory build/web                     # serve the web build
```

Web export uses single-threaded templates (`web_nothreads_release`), so no special COOP/COEP
headers are needed.

## Controls

| Input | Action |
| --- | --- |
| W A S D | Walk (camera-relative) |
| Mouse | Orbit camera (click the view to capture the pointer) |
| Space | Leap; hold in the air to Qi Glide; release early for a short hop |
| Shift / Q | Wind Step dash (Qinggong), costs 15 qi |
| E / F | Spirit Pulse: shockwave ring, restores qi near the stream, widens relic discovery to 11 m |
| J | Chronicle journal (relics, realms, cultivation stage) |
| Esc | Pause / resume |
| Enter / click | Begin from the title; R walks again after the Apex Altar |
| 1 – 5 | Demo shortcut: jump to the spawn of realm 1–5 |

## URL / command-line parameters

The main scene reads `?autostart=1&realm=N&z=Z&yaw=R&pitch=R&dist=M&t=S` from the browser
query string (web) or `--key=value` user arguments (desktop). Credited for review and testing.

## Architecture

| File | Role |
| --- | --- |
| `scripts/world_data.gd` | Deterministic world model: realms, path centreline, terrain height, stage pads, relics, updrafts, soul-stream waypoints, Cloud-Top Palace / sky-island specs, sky-life math |
| `scripts/sim_state.gd` | Pure pilgrimage simulation: movement, jump/coyote/buffer, glide, dash, pulse, updrafts, relics, realm transitions, cultivation stages, Apex victory |
| `scripts/world_build.gd` | Terrain mesh, karst spires and far peaks (MultiMesh), procedural trees, CC0 landmark architecture, Cloud-Top Palace, shrines, updrafts, valley mist |
| `scripts/mesh_lib.gd` | Procedural low-poly meshes and GLB loading / scaling / tint helpers |
| `scripts/sky_life.gd` | Yunhe Long dragon, Wutong Fenghuang, spirit cranes, spirit koi, astral koi, wish lanterns |
| `scripts/soul_stream.gd` | Soul-stream spline ribbon, 620 stream motes, ambient motes, pulse bursts and shockwave ring |
| `scripts/pilgrim.gd` | Robed pilgrim, walk bob, glide lean, camera-facing luminous scarf ribbon |
| `scripts/hud.gd` | Title screen, HUD, realm banner, relic toast, breakthrough line, journal, pause and ascension overlays |
| `scripts/main.gd` | Environment / sky / sun / fog / atmosphere blend, camera rig, input, wiring |
| `shaders/` | Sky, terrain, mist, spire, mote, ribbon, ring, beam, water, updraft, scarf shaders |
| `assets/models/` | 20 CC0 GLB models (see `CREDITS.md`) |
| `assets/fonts/` | Ma Shan Zheng + Cinzel (SIL OFL) |
| `tests/test_world.gd` | Headless invariant tests (335 checks) |
| `tests/model_probe.gd` | Dev probe: prints each GLB's bounding box and triangle count |
| `tools/shrink_glb.py` | Downscales embedded GLB textures |

## What is static, animated or autonomous

- **Autonomous (deterministic from elapsed time, never player-driven)**: Yunhe Long crossing
  (150 s cycle, 66 s crossing, cloud-sea fade), Wutong Fenghuang perch/flight loop (104 s),
  spirit cranes, spirit koi, astral koi, wish lanterns, Cloud-Top Palace floating islands,
  Apex astrolabe rings, drifting sky motes, soul stream.
- **Animated scene content**: pilgrim body + scarf, pulse ring/bursts, updraft columns, shrine orb bob.
- **Static scenery**: terrain, spires, procedural trees, all landmark architecture, shrines.
- **Interactive**: 15 relic shrines (proximity or Spirit Pulse discovery, journal entries),
  12 spirit updrafts, the Apex Altar (ends the pilgrimage), realm teleport shortcut keys.
- **Not implemented in this rewrite**: audio; villagers, preachers, duels and staged vignette
  NPCs from the original prototype; save/persistence; touch controls; a bespoke Fenghuang model
  (the Fenghuang currently uses a CC0 peacock model tinted vermilion/gold as an interim silhouette).
