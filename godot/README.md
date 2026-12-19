# Soulstream: Five Realms — Godot 4 project

This folder contains the Godot 4.8 rewrite of Soulstream: Five Realms. It ports the world model,
movement simulation, soul stream, sky life, five-realm progression, the 15 staged vignettes and
the roadside life from the original TypeScript prototype into GDScript, adds CC0 architecture,
creature and prop models for the look of the world, and synthesises all of its audio in code.
Beyond the port it adds three open-pocket places (Wutong Grove, Starfall Terrace, Lantern
Field), a 46-segment serpentine Yunhe Long, a nesting Fenghuang, a reactive Qilin beside its
jade-stone rest, seven speaking roadside figures, animated pilgrim limbs, a wonder music layer,
positional dragon and Qilin calls, and pause-menu volume sliders.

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
| M | Mute / unmute all sound (Master bus); a "Sound muted" line shows while muted |
| J | Chronicle journal (relics, realms, cultivation stage) |
| Esc | Pause / resume |
| Enter / click | Begin from the title; R walks again after the Apex Altar |
| 1 – 5 | Demo shortcut: jump to the spawn of realm 1–5 |

## URL / command-line parameters

The pilgrimage saves itself as `user://soulstream_save.json` (position, realm, cultivation stage,
relics, discovered places, ascension flag, music/effects trims and mute) on relic finds, place
discoveries, breakthroughs, realm crossings, pause, return to title, victory, volume/mute keys
and realm shortcuts. When a save exists, the title prompt reads "continue the pilgrimage" and
Enter/click restores it, including the saved volume trims; Restart clears it. `?nosave=1` (and
`?autostart=1`) disables loading and saving for review runs. In the web build `user://` lives in
IndexedDB, so the save survives a page reload.

Controls in play: WASD walk, mouse look, Space leap / hold to Qi Glide, Shift or Q Wind Step,
E or F Spirit Pulse, J Chronicle, Esc pause, M mute, `[` `]` music volume, `-` `=` effects
volume, 1-5 teleport to a realm (keeps relics, places and stage). The pause overlay also has
Music and Effects volume sliders that save with the pilgrimage. In dialogue: E, F, Enter,
Space or click advances, Esc or J closes. The hint bar lists them.

The main scene reads `?autostart=1&realm=N&z=Z&x=X&yaw=R&pitch=R&dist=M&t=S&mute=1` from the
browser query string (web) or `--key=value` user arguments (desktop). `x` places the pilgrim at a
lateral offset (clamped to the corridor) so a stage pad can be framed for review; `mute=1` starts
muted. For close review of sky life or distant scenery, `camx,camy,camz,tx,ty,tz` pin the camera
at a fixed position looking at a fixed target (for example the Wutong Fenghuang at its grove).
Credited for review and testing.

## Architecture

| File | Role |
| --- | --- |
| `scripts/world_data.gd` | Deterministic world model: realms, path centreline, terrain height, stage pads, relics, updrafts, soul-stream waypoints, Cloud-Top Palace / sky-island specs, sky-life math |
| `scripts/sim_state.gd` | Pure pilgrimage simulation: movement, jump/coyote/buffer, glide, dash, pulse, updrafts, relics, realm transitions, cultivation stages, Apex victory |
| `scripts/world_build.gd` | Terrain mesh, karst spires and far peaks (MultiMesh), procedural trees, CC0 landmark architecture, Cloud-Top Palace, shrines, updrafts, valley mist, the Starfall Terrace and Lantern Field pocket destinations, Qilin's Rest and drifting lanterns |
| `scripts/mesh_lib.gd` | Procedural low-poly meshes and GLB loading / scaling / tint helpers |
| `scripts/sky_life.gd` | Serpentine Yunhe Long (46 body segments, fins, head, 4 limbs, pearl), Wutong Fenghuang (vermilion firebird with nesting, preening and flight, plus nest), reactive Qingyan Qilin, spirit cranes, spirit koi, astral koi, wish lanterns |
| `scripts/realm_life.gd` | Living world: all 15 stage-pad vignettes (figures, props, banners, motes, soul-flame beacons) plus roadside villagers, sect drill formations, ten duels, four soul-ferry boats, the reactive Xuan skirmish and the dialogue spots |
| `scripts/dialogue.gd` | Dialogue spots and lines for the three speaking figures (Shendao preacher, Jade Sect sentinel, astral scholar) |
| `scripts/mesh_kit.gd` | Vertex-coloured mesh builder (boxes, cylinders, cones, spheres, octahedra, tori, lathes, ribbons) used by figures, props and the phoenix |
| `scripts/audio_synth.gd` | Procedural audio synthesis: five looping realm ambience beds, five 10 s realm music loops, an 8 s wonder layer, the glide wind loop and 16 event one-shots as 16-bit mono PCM |
| `scripts/audio_director.gd` | Audio playback: cross-fades the realm beds with the atmosphere blend, runs the music and wonder layers, the glide wind loop, a one-shot pool, a 4-voice positional pool, volume setters and the Master-bus mute |
| `scripts/soul_stream.gd` | Soul-stream spline ribbon, 620 stream motes, ambient motes, pulse bursts and shockwave ring |
| `scripts/pilgrim.gd` | Robed pilgrim, walk bob, glide lean, camera-facing luminous scarf ribbon |
| `scripts/hud.gd` | Title screen, HUD, realm banner, relic toast, breakthrough line, journal, pause and ascension overlays |
| `scripts/main.gd` | Environment / sky / sun / fog / atmosphere blend, camera rig, input, wiring |
| `shaders/` | Sky, terrain, mist, spire, mote, ribbon, ring, beam, water, updraft, scarf, banner shaders |
| `assets/models/` | 20 CC0 GLB models (see `CREDITS.md`) |
| `assets/fonts/` | Ma Shan Zheng + Cinzel (SIL OFL) |
| `tests/test_world.gd` | Headless invariant tests (781 checks) |
| `tests/model_probe.gd` | Dev probe: prints each GLB's bounding box and triangle count |
| `tools/shrink_glb.py` | Downscales embedded GLB textures |

## What is static, animated or autonomous

- **Autonomous (deterministic from elapsed time, never player-driven)**: Yunhe Long serpentine
  crossing (46 segments, 150 s cycle, 66 s crossing, cloud-sea fade), Wutong Fenghuang
  nesting/preening/flight loop (104 s, wings fold on the perch and spread in flight), spirit
  cranes, spirit koi, astral koi, wish lanterns, Lantern Field floating lanterns, Cloud-Top
  Palace floating islands, Apex astrolabe rings, drifting sky motes, soul stream,
  all stage-pad figures (chop, lunge, point, kneel, sway, walk cycles), roadside villagers on
  their chores, sect drill formations, ten circling duels with spirit bolts, four soul-ferry
  boats gliding along the Yellow Springs, fluttering banners, rising vignette motes and pulsing
  soul-flame beacons.
- **Animated scene content**: pilgrim body, swinging arms, landing squash/stretch and scarf, camera
  FOV kick in glide/dash, pulse ring/bursts, updraft columns, shrine orb bob, slow cloud/light/fog drift.
- **Static scenery**: terrain, spires, procedural trees, all landmark architecture, shrines, the
  stage-pad props (rice beds, bell frame, paifang ruins, daises, thrones, moored boat).
- **Reactive**: the Xuan skirmish notices and escalates when the pilgrim comes within 18 m and
  its outcome changes from `fall` to `flee`; the Qingyan Qilin notices within 24 m (with a
  positional jade chime) and flees within 15 m; seven dialogue figures across all five realms
  (preacher, bell keeper, Jade Sect sentinel, drill instructor, Yellow Springs boatman, astral
  scholar, empty-throne herald) open a dismissable dialogue panel within 4.8 m and re-arm after
  7.5 m.
- **Interactive**: 15 relic shrines (proximity or Spirit Pulse discovery, journal entries),
  12 spirit updrafts, three discoverable places (Wutong Grove, Starfall Terrace, Lantern Field),
  the Apex Altar (ends the pilgrimage), realm teleport shortcut keys, M mute toggle,
  Music/Effects sliders in the pause menu, dialogue advance/close keys.
- **Audio (all procedural, no audio files)**: one looping ambience bed and one 10 s music loop per
  realm cross-faded by the realm blend (warm wind, bamboo wind, hollow abyss moan, shimmering
  immortal pad, divine choir pad), an 8 s wonder layer that swells in after discoveries, relic,
  breakthrough or realm crossings, footsteps driven by the pilgrim's stride distance, jump, land,
  Wind Step dash, Spirit Pulse, relic chime, place chime, breakthrough swell, realm gong, updraft
  whoosh, Qi Glide wind loop, ascension hymn, Fenghuang call, skirmish gong, dragon call and
  Qilin chime (the last two play from world positions through a 3D voice pool). Mixed quietly:
  ambience at -16 dB, music at -21 dB, one-shots between -11 and 0 dB.
- **Not implemented in this rewrite**: touch controls; dialogue for the remaining vignette
  figures (the other figures are ambient and never react to the pilgrim); quests or combat;
  interiors for the two new pocket places (the Starfall door stays sealed); dialogue for the
  remaining vignette figures; adaptive music per place; GPU performance measurements.
