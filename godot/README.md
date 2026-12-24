# Soulstream: Five Realms — Godot 4 project

This folder contains the Godot 4.8 rewrite of Soulstream: Five Realms. It ports the world model,
movement simulation, soul stream, sky life, five-realm progression, the 15 staged vignettes and
the roadside life from the original TypeScript prototype into GDScript, adds CC0 architecture,
creature and prop models for the look of the world, and synthesises all of its audio in code.
Beyond the port it adds four open-pocket places (Wutong Grove, Starfall Terrace, Lantern
Field, Jade Mirror Garden), a 46-segment serpentine Yunhe Long, a nesting Fenghuang, a reactive
Qilin beside its jade-stone rest, seven speaking roadside figures, animated pilgrim limbs, a
wonder music layer, positional dragon and Qilin calls, and pause-menu volume sliders. Jade
Mirror Garden is a walled lotus court west of the Spiritual road: a moon gate opens onto a
lotus pond and water pavilion, arched bridge, plum trees, bamboo, scholar stones, lanterns and
an incense burner, with koi circling the pond. Three covered rooms can be
entered on foot: the Leaning Tower ground room (Starfall Terrace), the Registry Shrine
(Lantern Field) and the Grove Grotto (Wutong Grove). A small click gate in the web shell lets
the browser start audio without autoplay warnings.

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
Music and Effects volume sliders that save with the pilgrimage, and pausing freezes the
pilgrim's current pose. In the web build an "Enter the pilgrimage" gate appears before the
title screen; the engine and its audio start on that click. In dialogue: E, F, Enter,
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
| `scripts/world_data.gd` | Deterministic world model: realms, path centreline, terrain height, stage pads, relics, updrafts, soul-stream waypoints, Cloud-Top Palace / sky-island specs, sky-life math, covered interior sites, the Jade Mirror Garden site and colliders, new prop sites and collider shape specs |
| `scripts/sim_state.gd` | Pure pilgrimage simulation: movement, jump/coyote/buffer, glide, dash, pulse, updrafts, relics, realm transitions, cultivation stages, Apex victory |
| `scripts/world_build.gd` | Terrain mesh, karst spires and far peaks (MultiMesh), procedural trees, CC0 landmark architecture and new prop sites (courtyard compound, tea house, bamboo stands, stone/pagoda lanterns, hanging lantern clusters), the Starfall stream bridge, stream water ribbon and wing kerbs, the Jade Mirror Garden (LotusCourt model, pond water and bed, moon-gate wall, garden props, incense smoke and koi), Cloud-Top Palace, shrines, updrafts, valley mist, the Starfall Terrace and Lantern Field pocket destinations, Qilin's Rest, drifting lanterns and the three covered interiors (Leaning Tower room, Registry Shrine, Grove Grotto) with interior lights |
| `scripts/collision_world.gd` | Godot physics world: layer 1 walls (StaticBody3D of box/cylinder colliders from world data, props, bridge railings/wings and a corridor-edge boundary), layer 2 ground (concave terrain collision mesh built from the visible terrain grid plus the bridge deck box); pilgrim capsule resolution with continuous sweeps, X/Z wall sliding and contact stop, physics ground ray and camera wall ray |
| `scripts/mesh_lib.gd` | Procedural low-poly meshes and GLB loading / scaling / tint helpers |
| `scripts/sky_life.gd` | Serpentine Yunhe Long (46 body segments, fins, head, 4 limbs, pearl), Wutong Fenghuang (vermilion firebird with nesting, preening and flight, plus nest), reactive Qingyan Qilin, spirit cranes, spirit koi, astral koi, wish lanterns |
| `scripts/realm_life.gd` | Living world: all 15 stage-pad vignettes (figures, props, banners, motes, soul-flame beacons) plus roadside villagers, sect drill formations, ten duels, four soul-ferry boats, the reactive Xuan skirmish and the dialogue spots |
| `scripts/dialogue.gd` | Dialogue spots and lines for the seven speaking figures across all five realms |
| `scripts/mesh_kit.gd` | Vertex-coloured mesh builder (boxes, cylinders, cones, spheres, octahedra, tori, lathes, ribbons) used by figures, props and the phoenix |
| `scripts/audio_synth.gd` | Procedural audio synthesis: five looping realm ambience beds, five 10 s realm music loops, an 8 s wonder layer, the glide wind loop and 16 event one-shots as 16-bit mono PCM |
| `scripts/audio_director.gd` | Audio playback: cross-fades the realm beds with the atmosphere blend, runs the music and wonder layers, the glide wind loop, a one-shot pool, a 4-voice positional pool, volume setters, the Master-bus mute, player-state debug info and a shutdown that releases every voice; silent on the headless Dummy driver |
| `scripts/soul_stream.gd` | Soul-stream spline ribbon, 620 stream motes, ambient motes, pulse bursts and shockwave ring |
| `scripts/pilgrim.gd` | Robed pilgrim with sleeved arms on shoulder pivots, walk swing, glide spread, dash sweep, landing squash and take-off stretch, camera-facing luminous scarf ribbon |
| `scripts/hud.gd` | Title screen, HUD, realm banner, relic toast, breakthrough line, journal, pause and ascension overlays |
| `scripts/main.gd` | Environment / sky / sun / fog / atmosphere blend, camera rig, input, wiring |
| `shaders/` | Sky, terrain, mist, spire, mote, ribbon, ring, beam, water, updraft, scarf, banner shaders |
| `assets/models/` | 39 CC0 GLB models (38 in use; `peacock.glb` is kept unused; see `CREDITS.md`) |
| `assets/fonts/` | Ma Shan Zheng + Cinzel (SIL OFL) |
| `web/shell.html` | Custom web export shell: entry gate before the engine starts (audio after a user click), same loading overlay and config placeholders as the default shell |
| `tests/test_world.gd` | Headless invariant tests (1190 checks), including real Godot physics collision, ground-ray, bridge-crossing and Jade Mirror Garden gate/pond checks |
| `tests/model_probe.gd` | Dev probe: prints each GLB's bounding box and triangle count |
| `tools/shrink_glb.py` | Downscales embedded GLB textures |
| `tools/dequant_glb.py` | Converts `KHR_mesh_quantization` GLB accessors to float32 for Godot import |

## What is static, animated or autonomous

- **Autonomous (deterministic from elapsed time, never player-driven)**: Yunhe Long serpentine
  crossing (46 segments, 150 s cycle, 66 s crossing, cloud-sea fade), Wutong Fenghuang
  nesting/preening/flight loop (104 s, wings fold on the perch and spread in flight), spirit
  cranes, spirit koi, astral koi, wish lanterns, Lantern Field floating lanterns, Cloud-Top
  Palace floating islands, Apex astrolabe rings, drifting sky motes, soul stream, the four koi
  circling the Jade Mirror Garden lotus pond and the seven rising incense smoke puffs,
  all stage-pad figures (chop, lunge, point, kneel, sway, walk cycles), roadside villagers on
  their chores, sect drill formations, ten circling duels with spirit bolts, four soul-ferry
  boats gliding along the Yellow Springs, fluttering banners, rising vignette motes and pulsing
  soul-flame beacons.
- **Animated scene content**: pilgrim body, swinging arms, landing squash/stretch and scarf, camera
  FOV kick in glide/dash, pulse ring/bursts, updraft columns, shrine orb bob, slow cloud/light/fog drift.
- **Static scenery**: terrain, spires, procedural trees, all landmark architecture, shrines, the
  Jade Mirror Garden court, moon-gate wall, pavilion, bridge, lotus, lanterns and props, the
  stage-pad props (rice beds, bell frame, paifang ruins, daises, thrones, moored boat).
- **Reactive**: the Xuan skirmish notices and escalates when the pilgrim comes within 18 m and
  its outcome changes from `fall` to `flee`; the Qingyan Qilin notices within 24 m (with a
  positional jade chime) and flees within 15 m; seven dialogue figures across all five realms
  (preacher, bell keeper, Jade Sect sentinel, drill instructor, Yellow Springs boatman, astral
  scholar, empty-throne herald) open a dismissable dialogue panel within 4.8 m and re-arm after
  7.5 m.
- **Interactive**: 15 relic shrines (proximity or Spirit Pulse discovery, journal entries),
  12 spirit updrafts, four discoverable places (Wutong Grove, Starfall Terrace, Lantern Field,
  Jade Mirror Garden), the Jade Mirror Garden moon gate (walkable opening), walls, pond rim and
  props as Godot physics colliders, three covered rooms the pilgrim can walk into and is solid inside (Leaning Tower ground room,
  Registry Shrine, Grove Grotto), solid landmark buildings, gateways, pavilions, trees and
  lanterns via Godot physics colliders with wall sliding and camera collision, a real Godot
  terrain collision mesh and corridor-edge physics boundary (the pilgrim cannot fall through
  the ground or leave the map), the Starfall stream bridge the pilgrim walks across (deck on the
  ground layer, railings and approach wings on the wall layer), the Apex Altar
  (ends the pilgrimage), realm teleport shortcut keys, M mute toggle, Music/Effects sliders in
  the pause menu, dialogue advance/close keys.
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
  deeper furnishing or NPCs inside the three authored rooms; enterable versions of the imported
  temple and pavilion buildings or the Jade Mirror Garden pond, pavilion and bridge (all exterior
  scenery; the Starfall sealed door stays closed scenery); terrain is one
  concave collision mesh with a single step-rise limit (no per-surface physics materials, no
  authored cliff colliders, and jumping or gliding high over a wall still clears it); adaptive
  music per place; GPU performance measurements.
