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
- **Sky life** (`godot/scripts/sky_life.gd`): Yunhe Long celestial dragon is now a serpentine
  body of 46 MultiMesh segments with gold dorsal fins that follow its route in a travelling wave
  (`WorldData.long_body_point`), led by a procedural jade head (antlers, whiskers, gold eyes,
  flame mane) and four clawed limbs that paddle as the body passes, with the drifting pearl. It
  rides the 150 s / 66 s aerial cycle with cloud-sea fade and a positional dragon call when it
  enters the crossing. Wutong Fenghuang (procedural vermilion-and-gold firebird: crested head,
  two nine-feather wing fans, six tail plumes with gold eyes) has a 104 s cycle and three
  activities: it nests (bows over a built nest, sits low, still tail) for 12 s after landing,
  then preens (head sweeps the shoulder feathers) before flying. Three spirit cranes, three
  underworld spirit koi, two astral koi and eighteen drifting wish lanterns complete the sky.
  Motion is deterministic from elapsed time with visibility culling by viewer Z; only the Qilin
  reacts to the pilgrim (see below).
- **Living world** (`godot/scripts/realm_life.gd`, port of `src/game/realmLife.ts` and the
  roadside parts of `src/game/livingWorld.ts`):
  - **Figure meshes** (`_figure_mesh`) now carry a crossed collar, hanging sleeves with hands, a
    belt knot, a hem trim, a hair bun and hairpin, in addition to the robe, sash, hat, sword and
    basket options. They are still procedural robed figures, not rigged characters.
  - **All 15 stage pads** carry their staged scene with figures and motion:
    - Mortal Valley: `mortal-fields` (terraced rice beds, four farmers chopping), `mortal-bell-ruin`
      (cracked war-bell frame, two kneeling villagers and a swaying keeper), `mortal-sermon`
      (Shendaoist preacher on a dais pointing, seven kneeling listeners, halo ring).
    - Spiritual Mountain: `spirit-gate-ruin` (shattered Jade Sect paifang, two sword sentinels and
      a sweeping disciple), `spirit-drill` (nine disciples lunging in a 3×3 sword formation),
      `spirit-yao` (two horned yao spirit-beasts lunging at two cultivators).
    - Xuan Abyss: `xuan-standoff` (four xiandao and four modao adepts pointing across the road),
      `xuan-ferry` (four lantern bearers walking, a boatman swaying in a moored soul boat, two
      banners), `xuan-gate-ruin` (half-sunk dead-sect gate with two swaying shades and a kneeler).
    - Immortal Cosmos: `immortal-gate-ruin` (astral gate ruin with two kneelers and a sword
      warden), `immortal-kneel` (five survivors kneeling before a broken god-statue, a mourner),
      `immortal-scholar` (a swaying scholar beside a fallen blade and a floating lantern).
    - Divine Apex: `divine-sermon` (celestial preacher and nine kneeling host on a dais),
      `divine-procession` (five swaying figures between two banners), `divine-throne-ruin`
      (cracked sovereign throne with two sword guards and a pointing herald).
  - Every pad also has its props, fluttering banners where the prototype had them, rising
    additive motes, and the five story ruins carry a pulsing soul-flame beacon.
  - **Roadside life**: eight villagers walking their chores along the Mortal road (carrying
    shoulder poles or brooms), two six-disciple sect drill formations in Spiritual Mountain,
    four cultivator-vs-yao duels in Spiritual Mountain and six xiandao-vs-modao duels in Xuan
    Abyss (fighters circle each other with glowing blades and a pulsing spirit bolt), and four
    soul-ferry boats with boatmen and lanterns gliding along the Yellow Springs in the Xuan
    chasm. Pads and roadside groups are culled by distance to the viewer.
- **Audio** (`godot/scripts/audio_synth.gd`, `godot/scripts/audio_director.gd`): all sound is
  synthesised at startup as 16-bit mono PCM (no audio files, no audio licences):
  - Five 4-second looping ambience beds, one per realm, cross-faded by the same realm blend that
    drives the atmosphere: Mortal warm wind with a low drone, Spiritual bamboo wind with airy
    chimes, Xuan hollow abyss moan, Immortal shimmering high pad, Divine choir-like pad.
  - Five 10-second looping **music** pieces, one per realm (a pentatonic bell melody with a
    low answering bell every fifth step over a soft drone, seeded per realm), cross-faded by the
    same blend at -21 dB and ducked on the title. The `[` and `]` keys trim music by 3 dB per
    press; `-` and `=` trim effects, and the pause menu now has Music and Effects volume sliders.
    Trims and the mute flag are saved with the pilgrimage and restored on continue.
  - An 8-second **wonder layer** (high chimes over a soft fifth drone) swells in for 8-10 s on a
    relic, place discovery, breakthrough or realm crossing.
  - A pool of four **positional** `AudioStreamPlayer3D` voices plays the dragon call and the Qilin
    chime from their world positions; the other one-shots stay non-positional.
  - Event sounds triggered from the actual pilgrim events: footsteps (from stride distance while
    grounded, alternating pitch), jump, land, Wind Step dash, Spirit Pulse, relic discovery chime,
    place discovery chime ("place"), breakthrough swell, realm gong, updraft whoosh, Qi Glide
    wind loop (while gliding), the Fenghuang's rising call when it leaves its perch within view
    ("fenghuang_call"), the bronze gong when the Xuan skirmish begins nearby ("event_start") and
    the ascension hymn at the Apex Altar, the dragon call when Yunhe Long enters its crossing and
    the Qilin chime when it notices the pilgrim. Sixteen one-shots in total.
  - Mixed quietly: ambience at -16 dB (ducked 5 dB on the title screen), one-shots between -11 dB
    (footsteps) and 0 dB (breakthrough, victory).
  - `M` toggles mute on the Master bus and the HUD shows "Sound muted · press M to unmute".
- **World presentation** (`godot/scripts/world_build.gd`, `shaders/`): procedural corridor terrain
  with realm-blended vertex colours; MultiMesh karst spires, far peaks, rocks, floating-void
  islands and five kinds of procedural tree; custom sky shader (gradient, sun, painted cloud
  decks, stars, celestial nebula); valley mist sheet; per-realm fog, ambient, sun colour and
  elevation blended across 38 m transition bands; glow, ACES tonemapping and grading. Cloud
  cover, sun energy, ambient light and fog density now breathe slowly (about a 2-3 minute
  cycle) so the long walk never looks frozen.
- **Open pockets and place discovery**: `WorldData.OPEN_POCKETS` now holds four pockets where
  the pilgrim leaves the 44 m corridor: the **Wutong Grove** (Mortal, Z 430, west, to 64 m), the
  **Starfall Terrace** (Mortal, Z 360, east, to 80 m), the **Lantern Field** (Xuan Abyss,
  Z -208, west, to 72 m; a flat floor bridges the chasm there) and the **Jade Mirror Garden**
  (Spiritual Mountain, Z 200, west, to 74 m; see the bullet below). The two new pockets blend the
  hillside or chasm into a gentle floor and are kept clear of scatter trees and spires. Their
  scenery is procedural in `world_build.gd` (`_build_pockets`): Starfall Terrace has a broken
  pillar avenue, seven standing stones (one fallen, three with chiselled-away guardian faces), a
  stepped plinth with a bronze armillary gnomon and gold star chart, a sealed round bronze door
  with a seam and no handle, a walled hollow with a glowing star shard, and a leaning observatory
  tower as the far silhouette; Lantern Field has a dark still pool with a stone rim and causeway,
  a broken registry gate with rose and violet banners, five registry steles, a dark mirror slab,
  18 standing lantern poles and 12 floating soul lanterns that drift and bob. Places are listed
  in `WorldData.PLACES` (id, title, Chinese title, inscription, position, radius); reaching one
  fires a "place" event, a toast and records `visited_places` once per pilgrimage.
- **Qilin's Rest**: a ring of six jade stones on the Spiritual hillside beside the Qingyan
  Qilin's grazing ground (a habitat landmark, not an explained shrine).
- **Sky life (third creature)**: a procedural Qingyan Qilin (jade scales, antlers, flame mane,
  four legs, plume tail) built in `sky_life.gd` from `WorldData.qilin_state_at`: it grazes with
  its head lowered for 40 s, then prances a 56 s loop with leaps on the Spiritual hillside east
  of the road (Z 152), culled beyond 170 m. It reacts to the pilgrim: within 24 m it notices
  (freezes, turns to face the pilgrim, head raised for 2.2 s); if the pilgrim is within 15 m it
  then flees for 7 s at 7.5 m/s with leaps before calming on a cooldown, otherwise it calms.
  State is exposed as `qilin_state()` (`graze`, `prance`, `notice`, `flee`, `calm`). A positional
  jade chime plays from the hillside when it lifts its head to notice the pilgrim.
- **Reactive world event**: the Xuan roadside skirmish in `realm_life.gd` (`_build_skirmish`,
  `_update_skirmish`, `skirmish_phase`) at Z -62, 13 m west of the road. A 72 s loop: rest (26 s,
  hidden), gather (8 s, a xiandao and a modao adept walk in), clash (20 s, circling with glowing
  blades and a spirit bolt), aftermath (18 s, the modao adept falls and fades, the victor walks
  off, a torn banner and scorch mark remain). A bronze gong one-shot plays when a clash begins
  within 150 m. If the pilgrim comes within 18 m during gather or clash, both adepts notice
  (freeze and turn toward the pilgrim for 2.5 s, bolt hidden), then escalate (faster circling,
  larger bolt) and the outcome becomes `flee`: the modao adept flees instead of falling and the
  xiandao adept stands watch. Without an approach the outcome is `fall`. State resets on rest;
  exposed as `skirmish_state()` and `skirmish_outcome()`.
- **Covered interiors** (`WorldData.INTERIOR_SITES`, `WorldBuild._build_interiors`): three
  rooms the pilgrim can walk into through a ground-level doorway. The **Leaning Tower** at
  Starfall Terrace has a hollow ground room (ring wall with a 2 m doorway, jamb stones and
  lintel, floor slab, closed ceiling, spiral stair, pedestal with a glowing star shard and two
  armillary rings, four wall light slits, a warm interior light) and a leaning upper shaft of
  three overlapping drums above the roof. The **Registry Shrine** at Lantern Field is an
  open-front roofed hall (four pillars, lintel and plaque, layered hipped roof with upturned
  corner tips and ridge finials, plaster walls with glowing lattice windows, timber ceiling
  beams, altar with a glowing registry stele, banners, sconces, cushions, censer and offering
  table, one warm interior light). The **Grove Grotto** at Wutong Grove is a rock-hewn chamber
  (closed floor slab, back and side walls, front flanks with a 2.2 m doorway, lintel, ceiling
  slab, rough jamb stones, outer boulder mound kept outside the room, hanging rock teeth, stone
  lamp table, teal pool, glowing crystal clusters, teal and warm interior lights). Each site
  levels its own floor pad in `WorldData.ground_height_at` (a blend into the surrounding
  terrain) and is kept clear of scatter, spires and the grove trees. The pocket glow material
  now keeps its per-vertex tints, so lanterns, crystals and interior glows are coloured instead
  of clipping white. The rooms are solid: their walls, door jambs, pillars, altars, pedestals
  and furniture have matching Godot physics colliders (the doorways stay open). The sealed
  bronze door at the terrace stays closed scenery, and the imported temple and pavilion models
  remain exterior architecture.
- **Solid world and camera** (`godot/scripts/collision_world.gd`, `WorldData.prop_colliders`,
  `WorldData.interior_colliders`, `WorldData.pocket_colliders`, `WorldData.bridge_colliders`,
  `WorldData.boundary_colliders`): the world has two Godot physics bodies. Layer 1 (walls) is a
  `StaticBody3D` of box and cylinder shapes: interior walls and furniture, the Lantern Field
  pool rim, the Starfall standing stones, every landmark building placed through `_prop`, the
  new prop sites, the bridge railings and wing walls, and an invisible boundary mass along the
  corridor edges and both road ends. Gateways and open pavilions use separate posts so the
  pilgrim can pass; buildings get footprint boxes.
  Layer 2 (ground) is a second `StaticBody3D` holding a `ConcavePolygonShape3D` built from the
  same rows and `DX_COLS` grid as the visible terrain (so collision matches the mesh, including
  the Starfall rill), plus the bridge deck box.
  The pilgrim's capsule (0.42 m radius, 1.68 m tall) is resolved each simulation step against
  layer 1 with a continuous `cast_motion` sweep plus `intersect_shape` overlap tests, and the
  floor comes from a downward physics ray on layer 2 (falling back to
  `WorldData.ground_height_at` when no collider is present). A clear move returns the target;
  if the full move is blocked, the resolution tries a full X step then a full Z step so walls
  are slid along; if both axes are blocked it binary-searches with overlap tests to stop at the
  contact point. This prevents tunnelling through thin railings on slow frames and stops the
  pilgrim stalling before a wall. A step-rise limit blocks near-vertical faces (rise above
  `max(0.35 m, 1.8 × horizontal step)`), while ordinary hills and the gentle stream banks stay
  walkable. Starting below the surface snaps the pilgrim back up to the physics floor on the
  next step. The follow camera casts a ray on layer 1 from the look target to the desired
  position and pulls in front of any wall (0.38 m margin) before clamping to the ground, so
  entering a building or backing into a wall no longer clips the camera through geometry; the
  ground clamp runs after the wall ray so a hillside behind a building cannot lift the camera
  over its wall.
- **Starfall stream bridge** (`WorldData.BRIDGE`, `WorldData.stream_depth_at`,
  `WorldData.bridge_colliders`, `WorldBuild._build_bridge`): a shallow rill is cut into the
  Starfall Terrace pocket floor, running north-south across the lost observatory's approach
  avenue at Z 360 (local x -28, half-width 5.3 m at the bank, flat bed 1.8 m, 3.3 m deep,
  tapering out 18-26 m north and south). The bed is part of the height field, so the terrain
  mesh and its collision show the ravine. The CC0 Grab3D stone bridge spans it east-west at
  world (5.76, 360): the model base sits so the deck top (23.75 m) is flush with both banks,
  tilted to the 0.073 rad bank slope. Colliders: the deck is a layer-2 box (11.2 × 1.9 m walk
  lane) so the ground ray stands the pilgrim on it; two layer-1 railing boxes at ±1.09 m with a
  1.96 m clear lane keep the pilgrim off the stream; four low wing kerbs on the banks (local
  x ±5.35 to ±8.15) make the approach; the avenue's middle pillar spans (k = 3..5) were removed
  for the crossing. A translucent water ribbon follows the rill and six bank boulders sit
  outside the lane. The stream is reached on foot from the Mortal road by walking east at
  Z 360 along the terrace avenue; the two stone pagoda lanterns stand before the bridge.
- **Jade Mirror Garden** (`WorldData.GARDEN`, `WorldData.garden_colliders`,
  `WorldBuild._build_garden`): a fourth open pocket west of the Spiritual road at Z 200, reach
  74 m, with a level pad (radius 17 m, blend reach 26 m) at 46.84 m, about 3.4 m above the road.
  A 3dassets.dev moon-gate wall (3.58 m) stands at local x 13 with one straight wall bay per side
  and its moon leaf swung open; the opening is walkable. Inside is the 3dassets.dev
  `lotus-pond-pavilion` court placed so its paving sits at pad level: lotus pond (the model's
  water module is hidden and replaced by a teal translucent `PondWater` plane over a dark
  `PondBed`; lotus clusters and floating lanterns are raised 0.28 m), water pavilion with tea
  table and guqin, arched bridge, paving, rockery, bamboo, plum and a scene lantern and bench.
  Added props: four standing stone garden lanterns with warm `OmniLight3D`s, two plum trees in
  blossom, two bamboo clumps, two scholar stones, a rockery outcrop, a stone bench, two bonsai
  pots (Grab3D), a small koi basin (Grab3D) and a stone incense burner on a low slab with seven
  unshaded smoke puffs that rise, drift and grow over a loop. Four koi (the existing `koi-fish`
  model, warm and white tints) circle the open pond water on ellipses just under the surface.
  The garden is a named place in `WorldData.PLACES` (radius 15, discovery toast,
  `visited_places`). Colliders: pond box, pavilion and bridge boxes, scene and added prop
  boxes/cylinders, gate side boxes and straight wall boxes; the moon-gate opening stays clear.
  The pond, pavilion and bridge are solid scenery, not enterable. All ten 3dassets.dev models
  were converted from quantized glTF accessors with `godot/tools/dequant_glb.py` (float32
  positions and normals).
- **New CC0 props pass** (`WorldData.PROP_SITES`, `WorldBuild._build_new_props`): 32 placed
  sites using seven new CC0 models plus the existing kit. Mortal Valley gains a courtyard
  compound and a tea house on the east bank, stone lanterns along the road and two stone
  pagoda lanterns guarding the Starfall approach avenue, with hanging lantern clusters under
  the village paifang and by the tea house. Spiritual Mountain gains eight bamboo stands on
  both flanks of the sect road, three stone pagoda lanterns by the Jade Sect halls and a
  lantern cluster at the wayside pavilion. Xuan gains two pagoda lanterns flanking the Lantern
  Field causeway and a lantern cluster before the Registry Shrine. The Divine Apex gains four
  pagoda lanterns along the processional way and two lantern clusters at the gate. Lantern
  sites marked `light` carry a small warm `OmniLight3D` (energy 0.85, range 8 m, no shadow).
  Scatter trees and spires are kept clear around every new site. New models:
  `chinese-courtyard-house`, `stone-pagoda-lantern` (mint.gg) and `tea-house`,
  `hanging-lantern-cluster`, `stone-lantern`, `bamboo-grove-cluster`, `bridge` (Grab3D, CC0; the
  bridge is placed at the Starfall stream crossing, see the bullet above).
- **Dialogue figures** (`godot/scripts/dialogue.gd`, `Dialogue.SPOTS`): seven figures across all
  five realms speak when the pilgrim comes within 4.8 m: the Shendao preacher (Mortal sermon
  pad, Z 507.7), the keeper of the cracked bell (Mortal bell ruin, Z 507.5), the Jade Sect
  sentinel (Spiritual gate ruin, Z 262.1), the Jade Sect drill instructor (Spiritual drill pad,
  Z 258.5), the Yellow Springs boatman (Xuan ferry pad, Z -136.5), the astral scholar (Immortal
  scholar pad, Z -312.5) and the herald of the empty throne (Divine throne ruin, Z -664.5). Each
  has a seal portrait, name, role and three lines.
  The HUD shows a bottom dialogue panel; E, F, Enter, Space or click advances, Esc or J closes;
  the simulation pauses while a dialogue is open and the figure re-arms after the pilgrim moves
  7.5 m away. `dialogue_spots()` and `dialogue_spot_near()` expose the spots.
- **Distant landmarks**: Cloud-Top Palace massif (48 m) with pagoda and halls, two light pillars,
  two waterfalls, and three drifting floating islands, at world-fixed (90.2, 40.0), clear of the
  road and all stages.
- **CC0 architecture and props** (39 GLB models, 38 in use, see `godot/CREDITS.md`): paifang
  archways, village houses, a courtyard compound and tea house, lanterns, temple pavilion,
  garden pavilions, pagodas, Buddhist temple, palace halls, Forbidden City-style gate, Temple of
  Heaven, great-wall ruin, terracotta guardians, cherry grove, bamboo stands, and the Jade
  Mirror Garden lotus court, moon-gate wall, garden lanterns, incense burner, rockery, scholar
  stones, bench, plum trees, bamboo clumps, bonsai and koi basin. Placed as landmarks in
  each realm; distant props use visibility ranges.
- **Persistence** (`godot/scripts/save_game.gd`, `SimState.to_save_dict/from_save_dict`): the
  pilgrimage saves as JSON to `user://soulstream_save.json` (on the web build Godot stores
  `user://` in IndexedDB). It records position, realm, highest realm, cultivation stage, relics,
  discovered places, qi, scarf length, ascension flag, elapsed time and the audio settings
  (`music_gain`, `sfx_gain`, `muted`). Autosave fires on relic discovery, place discovery,
  breakthrough, realm crossing, pause, return to title, victory, volume/mute keys and the realm
  shortcut keys (which warp with `SimState.warp_to_place` and keep relics, places and stage).
  The title prompt switches to "continue the pilgrimage" when a save exists and Enter restores
  it, including the saved volume trims; Restart clears the save; `?nosave=1` and `?autostart=1`
  disable saving and loading. Verified end to end in the exported web build (see Verification).
- **Pilgrim**: procedural robed pilgrim with hood, sash and scroll bundle; camera-facing luminous
  scarf ribbon whose length grows with relics and cultivation stage. The two arms now hang on
  shoulder pivots and swing with the stride, spread wide and sweep back in Qi Glide, and trail
  back in a Wind Step dash; the body squashes on landing and stretches on take-off, and the
  camera widens its field of view slightly while gliding or dashing. The Wind Step stance
  recovers over about 0.2 s and landing squash fades over about 0.3 s; pausing freezes the
  pose, so a dash, glide or landing stance stays on screen while the pause menu is open.
- **HUD** (`godot/scripts/hud.gd`): title screen, realm name, cultivation stage, qi bar, relic
  counter, pilgrimage progress, realm banner, relic toast, breakthrough line, mute indicator,
  dialogue panel, Chronicle journal, pause overlay, ascension overlay. Fonts: Cinzel + Ma Shan Zheng (SIL OFL).
- **Web build**: single-threaded Godot web export (about 39.8 MB pck) served from `build/web`;
  `scripts/build_web.sh` runs the tests, exports, and copies the export icon to `favicon.ico` so
  the browser console stays clean. It uses the custom shell `godot/web/shell.html`, which shows
  an entry gate ("Enter the pilgrimage") and starts the engine only on that click, so the
  browser AudioContext is created after a user gesture and no autoplay warning appears in the
  console. Headless runs with the Dummy audio driver do not start voices (there is no audio
  device); the audio director also stops every voice and drops its stream when the tree exits.

## Verification

- `godot --headless --path godot --script res://tests/test_world.gd` — 1190 checks, all pass.
  The Jade Mirror Garden pass adds checks for: the fourth open pocket (west corridor limit 74 m,
  east side unchanged at 44 m, level pad across the court, gentle height above the road, clear of
  stage pads), the garden place lookup and discovery event/toast, the built `JadeMirrorGarden`
  group with `LotusCourt`, `PondWater` and `PondBed`, four animated koi and seven incense smoke
  puffs registered in `garden_life`, 28 garden collider specs, the garden ground ray matching the
  pad, a simulated walk from the road side through the open moon gate onto the court ending
  grounded, the straight wall bay stopping the pilgrim beside the gate, and the pond rim stopping
  a walk north from the paving; the model library check now covers all 39 GLB models.
  The ground-collision and bridge pass adds checks for: the terrain physics ray matching the
  height field at road, hillside, Spiritual, Xuan and Divine points; the bridge deck ray
  returning deck level 23.75 m while the stream bed lies over 3 m below; a simulated walk from
  the west approach across the deck to the east bank staying on the deck (never falling
  through), grounded at both ends; the railing stopping a sideways walk with the pilgrim still
  on the deck; the world-edge physics fence stopping the capsule beyond the corridor limit;
  the terrain below a surface start snapping the pilgrim back up; and the world build
  containing the `StarfallBridge` group with its water ribbon and over 150 collider specs.
  The solid-world pass adds checks for: the new asset library (all 39 GLB models load with
  geometry), the 32 prop sites (unique ids, models load, off the road lane, clear of relics,
  interiors and stage pads, no ground prop overlapping another, collider specs finite, hanging
  clusters without ground colliders), the collider set (interior, pocket and prop shapes) and
  real Godot physics behaviour in a `CollisionWorld` built before the tests: walking in through
  the tower doorway and being stopped by its pedestal, the tower side wall blocking (with a
  no-collider control passing through), the open shrine front being enterable, its side wall
  stopping the pilgrim, wall sliding on a diagonal input, the grotto door, a solid new stone
  lantern, the camera ray pulling in front of the shrine wall and staying free in the open.
  The gap-closing pass adds checks for: the three covered interiors (sites defined, reachable
  centres, level floor pads and flat floor 2 m around each, reachable doorways, a simulated walk
  from the doorway into each room ending grounded on its floor, room mesh and glow, an interior
  light bright enough to read inside, door offset), the audio voices (music, wonder and
  positional voices report playing with audible volume, positional trigger recording and call
  counter, shutdown stopping and clearing every voice), the Wind Step pose recovery and the
  paused-pose hold, and a short multi-frame wait after shutdown so the test run exits without
  leaked audio objects.
  New checks cover: the serpentine dragon body (46 segments on the route, spacing, travelling
  wave, 55-110 m span, tail behind head, MultiMesh/head/limbs/fins, culling), Fenghuang nesting
  and preening phases and nest, the pilgrim's arm swing, glide spread, landing squash and
  recovery, the two new pockets (corridor limits on each side, gentle terrace floor, bridged
  Xuan floor, open chasm elsewhere, clearance from stage pads), place discovery and toasts for
  Starfall Terrace and Lantern Field (once only), built pocket scenery and drifting lanterns,
  Qilin's Rest, the seven dialogue figures across five realms, the 10 s music loops, the wonder
  layer (length, level, seam), the two new one-shots (16 total), positional `play_at`, the
  wonder trigger, volume setters and the cleared toasts on continue.
  New checks cover: all 15 stage pads have figures and motion kinds on their flat pads, expected
  figure counts and motion kinds per key pad, roadside counts (8 villagers, 10 duels, 4 boats,
  5 beacons, 89 motes), crowd motion over time, distance culling, duel circling, ferry-boat
  travel, the procedural phoenix (body, head, wings, six plumes, wing sweep/span, climb, warm
  red/gold vertex colours with full alpha), banner tints are opaque colours, the Qingyan Qilin
  (graze/prance states, leaps, ground contact, heading, culling, head pose), the Xuan skirmish
  (phase boundaries, cycle repeat, gather approach, clash circling and bolt, aftermath banner
  and scorch, culling), the open pocket (west widening, corridor elsewhere, walking to the grove
  fires discovery and clamps at the outer edge), persistence (save/load round trip, restored
  fields, ascended save returns to the end screen, clear), all five ambience beds and all five
  music loops (length, level, loop seam, distinctness), all fourteen one-shots (duration, level),
  stream loop flags, the audio director's Master-bus mute toggle and music/effects trims,
  reactive skirmish (notice pause, escalation, flee vs fall outcome, reset on rest), reactive
  Qilin (notice, flee when near, calm when far, cooldown), dialogue spots (three figures, trigger
  radius, re-arm distance, line advance and close), `warp_to_place` keeping relics/places/stage,
  and audio settings in the save round trip.
- `bash scripts/build_web.sh` passes the tests and exports cleanly.
- Browser check on the web build over port 3000: starts, title screen loads, Enter starts play,
  walking/jumping/dash/pulse work, `M` toggles mute (debug shows `muted: true` and
  `master_muted: true`, then back), the AudioContext is running, the realm ambience bed for the
  current realm is active, and the console has no errors (the only earlier 404 was the browser's
  automatic `/favicon.ico` request, now served).
- Screenshots of the web build show figures on stage pads in all five realms: Mortal row (farmers
  at rice beds, bell ruin with kneeling villagers, sermon crowd), Spiritual drill (nine
  disciples, gate sentinels, yao beast beyond), Xuan standoff (two factions facing off) and Xuan
  ferry (lantern bearers, boatman, banners, koi), Immortal kneel (five kneelers before the broken
  god-statue, mourner, halo ring), Immortal scholar (scholar, floating lantern, fallen blade) and
  Immortal gate ruin (pillars with light shafts, gold banner, kneelers, sword warden), and
  Divine sermon (preacher, kneeling host, throne ruin and procession). Frame rate in the
  software-rendered browser is low (about 1–2 fps); performance on hardware GPUs was not
  measured.
- Fenghuang screenshots (perched in the grove canopy, and flying between the karst spires) show
  the procedural vermilion-and-gold firebird with swept-back wings when perched and spread
  feathers in flight. A colour bug found during this check was fixed: `Color(0xRRGGBB)` in
  GDScript is the RGBA-int constructor, so the phoenix and the stage banners had wrong colours
  and alpha; all such colours now use hex strings, and tests guard the phoenix vertex colours and
  banner tints. The perched wing pose was also changed to sweep the wings back along the body.
- Review camera: URL parameters `camx,camy,camz,tx,ty,tz` pin the camera at a fixed position and
  target (used to frame the Fenghuang and distant pads); they are documented in `godot/README.md`.
- Browser check of the follow-up pass (new preview origin): title -> Enter -> playing at
  z=545 with console errors `[]`; debug audio shows `ambient_realms: [0]`, `music_realms: [0]`,
  `muted: false`. At `realm=0, z=430, x=-96` the debug shows `places: ["wutong-grove"]` and the
  "Wutong Grove" toast; screenshot `shots/godot-v-grove-discovery.png` shows the toad roost
  canopy with the vermilion Fenghuang perched above the toast. At `realm=2, z=-58, t=43` the
  debug shows `skirmish: "clash"`, Realm 2 ambience and music active, and the screenshot
  `shots/godot-v-skirmish-clash.png` shows the xiandao and modao adepts facing off with glowing
  blades and a spirit bolt. The screenshot `shots/godot-v-qilin.png` shows the jade Qilin on the
  green Spiritual hillside.
- Browser check of the reactive pass (exported web build, console errors `[]` in every run):
  - Persistence: started a fresh save at the Wutong Grove (`places: ["wutong-grove"]`), walked to
    the Outer Gate Sword Manual relic in Spiritual Mountain (`relics: 1`), trimmed music to +6
    and effects to -3, crossed into Spiritual Mountain with the `2` key (`realm: 1`, autosave on
    the crossing), then reloaded the page. The title prompt read "continue the pilgrimage"
    (`shots/godot-v-persist-title-continue.png`); Enter restored `realm: 1`, `places:
    ["wutong-grove"]`, `relics: 1`, `music_gain: 6`, `sfx_gain: -3`
    (`shots/godot-v-persist-restored.png`, before reload `shots/godot-v-persist-before-reload.png`).
    A bug found here was fixed: the realm shortcut now runs one simulation step so the realm
    crossing autosaves even when a dialogue opens at the arrival point.
  - Dialogue: the Shendao preacher opened on approach (`dialogue.open: true`, spot
    `shendao-preacher`), advanced through lines 1/3 and 2/3 with E and closed with Esc
    (`shots/godot-v-dialogue-preacher-1.png`, `-2.png`, `-closed.png`); the Jade Sect sentinel
    opened when the pilgrim arrived at the Spiritual gate ruin and closed with Esc
    (`shots/godot-v-dialogue-sentinel.png`, `-sentinel2.png`).
  - Skirmish: approaching to 12 m at `t=43` gave `skirmish_state: "notice"`
    (`shots/godot-v-skirmish-notice.png`, both adepts turned to the pilgrim), then `"escalate"`
    (`shots/godot-v-skirmish-escalate.png`), then `"aftermath-flee"` with `skirmish_outcome:
    "flee"` (`shots/godot-v-skirmish-flee.png`, the modao adept gone and the xiandao adept
    standing watch). Staying on the road centre gave `"aftermath-fall"` with `"fall"`
    (`shots/godot-v-skirmish-far-fall.png`, the modao adept fallen).
  - Qilin: approaching to 10 m gave `qilin: "notice"` (`shots/godot-v-qilin-notice.png`, the
    Qilin turned toward the pilgrim on the ridge) and then `qilin: "flee"`
    (`shots/godot-v-qilin-flee.png`, the ridge empty).

- Browser check of the creature / place / feel pass (exported web build, Chromium, new preview
  origin, no console errors in any run; only browser warnings about audio autoplay before a
  gesture and software GL readback):
  - Starfall Terrace: loading at the ruin (`?autostart=1&realm=0&z=360&x=31`) recorded
    `places: ["starfall-terrace"]`, showed the "Starfall Terrace" toast and started the wonder
    layer (`wonder: true`, rising to -30.4 dB). `shots/godot-w-starfall-discover.png` shows the
    pilgrim on the plinth inside the gold armillary ring with the toast, star-chart studs and
    standing stones; `shots/godot-w-starfall-overview.png` shows the ruin from the road side
    with the defaced guardian stone, fallen stone, gnomon and the leaning tower at the right.
  - Lantern Field: loading at the pool (`?autostart=1&realm=2&z=-208&x=-62`) recorded
    `places: ["lantern-field"]` with the toast and wonder layer. `shots/godot-w-lantern-discover.png`
    shows the pilgrim on the glowing pool edge among floating lanterns with the toast;
    `shots/godot-w-lantern-overview.png` shows the rimmed pool, standing and floating lanterns,
    registry gate and causeway from above.
  - Dragon: at `?autostart=1&realm=1&z=200&t=33` the debug reported `dragon_segments: 46` and
    `audio.last_positional: "dragon_call"`; `shots/godot-w-dragon-serpent.png` shows the jade
    serpentine body with gold fins snaking across Spiritual Mountain in an S-curve with its pearl.
  - Fenghuang: at `?autostart=1&realm=0&z=430&t=82` the debug reported `fenghuang: "nesting"`;
    `shots/godot-w-fenghuang-nest.png` shows the firebird settled low in the canopy with head
    bowed over the nest among the blossom trees.
  - Pause menu: `shots/godot-w-pause-sliders.png` shows the Music volume and Effects volume
    sliders in the pause overlay.

- Browser check of the gap-closing pass (exported web build with the `godot/web/shell.html`
  gate, Chromium, same preview origin):
  - Entry gate and console: the page shows the gate ("SOULSTREAM / 五界 / Five Realms · A
    Xianxia Pilgrimage / Enter the pilgrimage"); the engine loads and enters play only after
    clicking the button. A clean run (autostart at Starfall Terrace, waited through a place
    discovery, wonder layer and music ramp, no screenshots) returned an empty console list (no
    audio warnings, no errors). `shots/godot-w2-gate.png` shows the gate.
  - Poses, from real key input in play (W run, Shift dash, Space hold glide, release to land):
    dash reported `arm_l_x: 1.19, arm_l_z: -0.55, spread: 0.2, lean: -0.34, dash_timer: 0,
    grounded: true` (`shots/godot-w2-dash.png`, pilgrim leaning forward with both arms swept
    back and dash motes behind); glide reported `gliding: true, spread: 1.07, arm_l_z: -1.42,
    arm_r_z: 1.42, arm_l_x: -0.5, lean: -0.44, fov: 61.2` (`shots/godot-w2-glide.png`, arms
    spread wide mid-air); landing reported `grounded: true, squash: 0.11, body_scale_y: 0.89,
    fov: 58.3` (`shots/godot-w2-land.png`, body compressed on the ground).
  - Interiors: at `?autostart=1&realm=0&z=352.1&x=52.5&yaw=-1.17&pitch=0.16&dist=7.2` holding
    W walked the pilgrim from the doorway (52.5, 352.1) to (54.1, 351.4), grounded at
    y 30.4, 1.26 m from the tower centre; `shots/godot-w2-tower-walkin.png` shows the pilgrim
    inside the tower room with the stair, pedestal glow and ceiling. `shots/godot-w2-tower-outside.png`
    shows the hollow tower from the terrace with the leaning upper shaft.
    `shots/godot-w2-shrine-inside.png` and `shots/godot-w2-shrine-outside.png` show the
    Registry Shrine interior (walls, windows, beams, ceiling, altar, stele, banners, cushions,
    censer) and its open front from the pool side. `shots/godot-w2-grotto-inside.png` and
    `shots/godot-w2-grotto-outside.png` show the Grove Grotto chamber (walls, stalactites,
    lamp table, pool, crystals) and its rock doorway; the grove ring tree that blocked the
    entrance in the first capture was removed. An earlier tower interior close-up
    (`shots/godot-w2-tower-inside.png`) was taken before the light was toned down.
  - Audio state: after arriving at Starfall Terrace, `music_playing: true` with
    `music_realms: [0]` and `music_volume_db: -21.1` at steady level (it ramps from -80 at
    about 0.9/s; -38.8 dB during the first seconds), `ambient_realms: [0]`,
    `wonder_playing: true` with `wonder_volume_db: -26.4` (rising toward -17) and
    `wonder_timer: 6.7` after the place discovery. At realm 1, z 200, t 33:
    `last_positional: "dragon_call"`, `last_positional_playing: true` (captured at the trigger),
    `last_positional_db: 1.0`, `positional_plays: 1`, `music_playing: true` for realm 1 at
    -34.2 dB while ramping, `ambient_realms: [1]`. Walking toward the grazing Qilin until it
    lifted its head gave `qilin: "notice"`, `last_positional: "qilin_chime"`,
    `last_positional_playing: true`, `last_positional_db: 0.0`, `positional_plays: 2`.

- Browser check of the solid-world and new-assets pass (exported web build, 37 MB pck, new
  preview origin, Chromium):
  - The engine loaded with 153 static collider shapes; the gate click still starts play and the
    console shows only the browser's own WebGL ReadPixels performance notices from the
    screenshots, no game errors or audio warnings.
  - Courtyard wall collision, real key input: at Z 480 beside the new courtyard compound the
    pilgrim walked east with W from x -8.0 to x -1.1 and stopped at the compound wall (wall face
    plus capsule radius), grounded at y 10.5 (`shots/godot-w3-courtyard-walk.png`).
  - Tower interior camera, standing inside the Leaning Tower room (54.7, 30.4, 350.4) with the
    camera pointing at a wall behind: `camera_distance` dropped from 9.5 m to 2.8 m and the
    camera stayed inside the room (`camera_pos` 57.3, 33.1, 351.5; screenshot
    `shots/godot-w3-tower-cam-pull.png`). Earlier walking in from the doorway with W ended at
    (53.7, 30.4, 351.5), 1.7 m from the tower centre, with the camera looking through the open
    door (`shots/godot-w3-tower-camera.png`).
  - New props seen in play: the mortal courtyard compound on the east bank with its red gate
    (`shots/godot-w3-village.png`); the Spiritual bamboo stand on the hillside beside the sect
    road (`shots/godot-w3-spirit-bamboo.png`); the Xuan causeway, gate and lantern-lit Registry
    Shrine at Lantern Field (`shots/godot-w3-xuan-lanterns.png`); the Starfall approach avenue
    with the two new glowing stone pagoda lanterns, standing stones, armillary and leaning
    tower (`shots/godot-w3-starfall-approach.png`).
- Browser check of the ground-collision and bridge pass (exported web build, 37 MB pck,
  Chromium, real W/A/D key input):
  - The engine reports 517 collider shapes (terrain mesh, bridge deck/railings/wings,
    interiors, props, boundary) and bridge data `{x: 5.8, z: 360, deck_y: 23.75}`.
  - Walking to the bridge from the Mortal road: spawned on the west approach at
    (x -8.2, y 22.7, z 360) and held W with yaw -PI/2. The pilgrim followed the avenue up to
    the deck (x 5.6, y 23.7, grounded), then crossed the whole span to the east bank
    (x 21.1, y 24.4, z 360, grounded, `places: ["starfall-terrace"]`). Samples between x 6.6
    and x 10.2 kept y 23.8 (deck level) with zero lateral drift; the lowest y on the span was
    23.8 and never near the 20.4 m stream bed. Screenshot with the pilgrim on the deck:
    `shots/godot-w4-bridge-pilgrim.png`; side view of the three-arched bridge, water and
    pilgrim from a pinned camera at (5.8, 27.6, 346): `shots/godot-w4-bridge-crossing.png`;
    east bank exit: `shots/godot-w4-bridge-east-exit.png`.
  - Railings, standing on the deck at (5.8, 23.8, 360): holding D moved the pilgrim along the
    deck to z 360.6 and stopped there (y 23.8, grounded); holding A brought it to z 359.4 and
    stopped (y 23.8, grounded), so the railings block both sides without leaving the deck.
  - World edge at Z 520: spawned at (x 32.0, y 1.6) on the east side and held W uphill. The
    pilgrim climbed to y 10.0 and stopped at x 45.0, grounded, at the physics boundary just
    inside the 45.4 corridor limit (pcx 1.4 + 44 m); it did not fall, pass the edge or leave
    the map. Earlier at Z 500 the steep ridge stop at dx ~40.6 showed the step-rise limit
    holding the pilgrim on the hillside instead of letting it climb the near-vertical face.
  - Console: only the browser's own WebGL `ReadPixels` performance warnings from screenshots;
    no game errors, failed requests or audio warnings.
- Browser check of the Jade Mirror Garden pass (exported web build, 39.8 MB pck, Chromium,
  real W key input):
  - The engine reports 545 collider shapes, including the garden colliders. Spawned on the
    garden approach east of the wall at (x -35.0, y 46.7, z 198.5) and held W with yaw +PI/2.
    The pilgrim walked through the open moon gate and stopped at (x -45.0, y 46.8, z 198.5),
    grounded, with `places: ["jade-mirror-garden"]` and the discovery toast on screen. The
    screenshot `shots/godot-w5-garden-gate.png` shows the pilgrim in the moon gate, with the
    pavilion, pond, blossom tree, bamboo and rockery beyond.
  - Pond rim: spawned on the court paving at (x -48.7, y 46.8, z 206.2) and held W with yaw 0
    (north, toward the pond). The pilgrim stopped at z 202.5 (local z 2.5), x -48.7, y 46.8,
    grounded, at the pond rim; it did not enter the water or fall.
  - In-play view `shots/godot-w5-garden-pond.png`: the pilgrim on the court before the water
    pavilion, with two lit standing lanterns, the incense burner on its slab, a bonsai pot, the
    koi basin, the lotus pond and the arched bridge. Elevated overview from a pinned camera:
    `shots/godot-w5-garden-overview.png`.
  - Console: only the browser's own WebGL `ReadPixels` performance warnings; no game errors or
    failed requests.

## Known limitations and differences from the TypeScript prototype

- **Vignette figures are mostly ambient**: seven figures (preacher, bell keeper, Jade Sect
  sentinel, drill instructor, Yellow Springs boatman, astral scholar, empty-throne herald) have
  short dismissable dialogue; the other vignette figures never react to, block or talk to the
  pilgrim, and there are no quests or combat. The prototype's
  Shendaoist roadside preacher shrines with rotating halo wheels and orbiting scrolls were not
  ported as separate roadside shrines (the pad sermon keeps the preacher and halo ring).
- **Covered interiors**: three authored rooms (the Leaning Tower ground room, the Registry
  Shrine and the Grove Grotto) render, can be entered on foot and are solid (walls, jambs,
  pillars, altars and pedestals collide; doorways stay open). They contain no NPCs, pickups or
  events and are modest in size; the sealed bronze door at Starfall Terrace does not open. The
  imported temple, pagoda and pavilion models remain exterior scenery (their footprint boxes
  are solid but their doors do not open).
- **Collision limits**: terrain collision is one concave mesh on ground layer 2 built from the
  visible terrain's row/column grid (4 m in Z, 2-10 m in X), plus the bridge deck box; there are
  no per-surface physics materials and no separately authored cliff colliders. The floor is a
  single downward ray at the pilgrim's column, and the step-rise limit only blocks steep rises
  (a jump or glide over a wall still clears it, since walls are on layer 1 and the step limit
  applies only while grounded). Terrain without a boundary box would end at the terrain mesh
  edge; the invisible boundary masses cover the full corridor edge and both road ends. The
  bridge stream banks outside the wing kerbs are gentle enough to walk down into the rill. The
  walk lane on the bridge is 1.96 m between railings, so a dash into a railing stops at the
  contact. Static shapes are not visibly marked or debug-drawn in game; physics was verified in
  headless tests and in the exported web build in Chromium.
- **Fenghuang**: a procedural vermilion firebird rather than the tinted peacock (the peacock GLB
  is still in `assets/models/` but is no longer loaded). Its perch sits among the blossom
  canopies rather than on a dedicated wutong trunk; the nest is a procedural bowl with three eggs
  that can be hidden by the canopy from some angles. Nesting and preening are simplest-phase
  poses (no feeding, no eggs hatching, no reaction to the pilgrim).
- **Dragon**: the body is now segment-animated and serpentine, but its route and timing are the
  same fixed 150 s / 66 s crossing loop; it does not rest in clouds, follow rivers or react to
  the pilgrim. The CC0 `chinese-dragon.glb` model is no longer loaded by the game.
- **Pockets**: the two new places are scenery, discovery and the three rooms above only: the
  sealed door does not open, the star shard and mirror slab are static props, and the other
  structures have no interior. The Wutong Grove terrain is unchanged except for the grotto's
  floor pad; the Starfall Terrace, Lantern Field and Jade Mirror Garden use level floor pads.
- **Jade Mirror Garden**: scenery, koi motion, incense smoke and place discovery only. The
  water pavilion, arched bridge and lotus pond are exterior models; the pavilion floor and
  bridge cannot be walked on and the pond cannot be entered (the pond box, pavilion box and
  bridge box are solid). The koi and smoke loops are deterministic elapsed-time animations with
  no interaction; the pond water is a flat translucent plane with no shader waves.
- **Not ported to Godot**: touch controls; the original HUD's display-range selector.
- **Simulation depth**: the Qilin cycle and the Xuan skirmish are deterministic elapsed-time
  loops with distance culling plus one reaction tier each (notice, then flee or escalate); they
  do   not persist outcomes between sessions or vary between cycles beyond that. The Wutong Grove
  grove is the existing cherry-blossom grove (no dedicated wutong trees were added).
- **Audio limits**: still mono 16 kHz synthesis; music is one 10 s loop per realm plus the
  shared wonder layer (no adaptive layers per place); only the dragon call and Qilin chime are
  positional (no HRTF or reverb); the mix was checked by synthesis tests and browser player
  state, not by ear. Headless runs with the Dummy audio driver do not start voices, and the web
  build needs the entry-gate click before audio can start (browser autoplay rule).
- **Persistence limits**: one save slot; saves position, progress and audio settings, not
  world-event state (the skirmish and creatures always run on session elapsed time). Reload and
  continue were verified in the exported web build in Chromium; other browsers were not tested.
- **Performance**: multi-thousand-triangle GLB props rely on visibility ranges; stage crowds are
  MultiMeshes updated only when the viewer is within 190 m. GPU frame rate was not measured.
- **Tests** cover deterministic world data, sky-life math, simulation rules, realm-life staging
  and audio synthesis; they are not full gameplay integration tests.
