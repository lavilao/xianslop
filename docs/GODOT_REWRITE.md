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
  (procedural vermilion-and-gold firebird: crested head, two nine-feather wing fans that fold when
  perched and flap in flight, six tail plumes with gold eyes; 104 s perch/flight cycle), three
  spirit cranes, three underworld spirit koi, two astral koi, eighteen drifting wish lanterns.
  All motion is deterministic from elapsed time; visibility culling by viewer Z; nothing reacts
  to the player.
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
  - Five 6-second looping **music** pieces, one per realm (a sparse pentatonic bell melody over a
    soft drone, seeded per realm), cross-faded by the same blend at -21 dB and ducked on the title.
    The `[` and `]` keys trim music by 3 dB per press; `-` and `=` trim effects. Trims and the
    mute flag are saved with the pilgrimage and restored on continue.
  - Event sounds triggered from the actual pilgrim events: footsteps (from stride distance while
    grounded, alternating pitch), jump, land, Wind Step dash, Spirit Pulse, relic discovery chime,
    place discovery chime ("place"), breakthrough swell, realm gong, updraft whoosh, Qi Glide
    wind loop (while gliding), the Fenghuang's rising call when it leaves its perch within view
    ("fenghuang_call"), the bronze gong when the Xuan skirmish begins nearby ("event_start") and
    the ascension hymn at the Apex Altar. Fourteen one-shots in total.
  - Mixed quietly: ambience at -16 dB (ducked 5 dB on the title screen), one-shots between -11 dB
    (footsteps) and 0 dB (breakthrough, victory).
  - `M` toggles mute on the Master bus and the HUD shows "Sound muted · press M to unmute".
- **World presentation** (`godot/scripts/world_build.gd`, `shaders/`): procedural corridor terrain
  with realm-blended vertex colours; MultiMesh karst spires, far peaks, rocks, floating-void
  islands and five kinds of procedural tree; custom sky shader (gradient, sun, painted cloud
  decks, stars, celestial nebula); valley mist sheet; per-realm fog, ambient, sun colour and
  elevation blended across 38 m transition bands; glow, ACES tonemapping and grading.
- **Hybrid open pocket and place discovery**: `WorldData.OPEN_POCKETS` widens the 44 m corridor
  on the west side of Mortal Valley around Z 430 (to 64 m) so the pilgrim can leave the road and
  walk into the Wutong Grove. Reaching it fires a "place" event, a "Wutong Grove" toast and
  records `visited_places` in the simulation. It is discovered once per pilgrimage.
- **Sky life (third creature)**: a procedural Qingyan Qilin (jade scales, antlers, flame mane,
  four legs, plume tail) built in `sky_life.gd` from `WorldData.qilin_state_at`: it grazes with
  its head lowered for 40 s, then prances a 56 s loop with leaps on the Spiritual hillside east
  of the road (Z 152), culled beyond 170 m. It reacts to the pilgrim: within 24 m it notices
  (freezes, turns to face the pilgrim, head raised for 2.2 s); if the pilgrim is within 15 m it
  then flees for 7 s at 7.5 m/s with leaps before calming on a cooldown, otherwise it calms.
  State is exposed as `qilin_state()` (`graze`, `prance`, `notice`, `flee`, `calm`).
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
- **Dialogue figures** (`godot/scripts/dialogue.gd`, `Dialogue.SPOTS`): three roadside figures
  speak when the pilgrim comes within 4.8 m: the Shendao preacher on the Mortal sermon pad
  (Z 507.7), the Jade Sect sentinel at the Spiritual gate ruin (Z 262.1) and the astral scholar
  on the Immortal scholar pad (Z -312.5). Each has a seal portrait, name, role and three lines.
  The HUD shows a bottom dialogue panel; E, F, Enter, Space or click advances, Esc or J closes;
  the simulation pauses while a dialogue is open and the figure re-arms after the pilgrim moves
  7.5 m away. `dialogue_spots()` and `dialogue_spot_near()` expose the spots.
- **Distant landmarks**: Cloud-Top Palace massif (48 m) with pagoda and halls, two light pillars,
  two waterfalls, and three drifting floating islands, at world-fixed (90.2, 40.0), clear of the
  road and all stages.
- **CC0 architecture and props** (20 models, see `godot/CREDITS.md`): paifang archways, village
  houses, lanterns, temple pavilion, garden pavilions, pagodas, Buddhist temple, palace halls,
  Forbidden City-style gate, Temple of Heaven, great-wall ruin, terracotta guardians, cherry
  grove. Placed as landmarks in each realm; distant props use visibility ranges.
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
  scarf ribbon whose length grows with relics and cultivation stage.
- **HUD** (`godot/scripts/hud.gd`): title screen, realm name, cultivation stage, qi bar, relic
  counter, pilgrimage progress, realm banner, relic toast, breakthrough line, mute indicator,
  dialogue panel, Chronicle journal, pause overlay, ascension overlay. Fonts: Cinzel + Ma Shan Zheng (SIL OFL).
- **Web build**: single-threaded Godot web export (about 30 MB pck) served from `build/web`;
  `scripts/build_web.sh` runs the tests, exports, and copies the export icon to `favicon.ico` so
  the browser console stays clean.

## Verification

- `godot --headless --path godot --script res://tests/test_world.gd` — 633 checks, all pass.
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

## Known limitations and differences from the TypeScript prototype

- **Vignette figures are mostly ambient**: three roadside figures (Shendao preacher, Jade Sect
  sentinel, astral scholar) have short dismissable dialogue; the other vignette figures never
  react to, block or talk to the pilgrim, and there are no quests or combat. The prototype's
  Shendaoist roadside preacher shrines with rotating halo wheels and orbiting scrolls were not
  ported as separate roadside shrines (the pad sermon keeps the preacher and halo ring).
- **Audio is procedural and simple**: mono 16 kHz synthesis, no music, no positional audio, no
  per-channel volume sliders (only the Master-bus mute). The mix was checked by state and
  synthesis tests, not by ear in this environment.
- **Fenghuang**: now a procedural vermilion firebird rather than the tinted peacock. The peacock
  GLB is still in `assets/models/` but is no longer loaded by the game. Its perch sits in the
  canopy of the cherry-blossom grove rather than on a dedicated wutong trunk, and its flight is
  the deterministic 104 s loop (no nesting, feeding or reactions).
- **Not ported to Godot**: touch controls; the original HUD's display-range selector; the dragon
  remains a static sculpted mesh flown along its route rather than a segment-animated serpentine
  body.
- **Simulation depth**: the Qilin cycle and the Xuan skirmish are deterministic elapsed-time
  loops with distance culling plus one reaction tier each (notice, then flee or escalate); they
  do not persist outcomes between sessions or vary between cycles beyond that. The Wutong Grove
  pocket is the only open pocket so far, and its grove is the existing cherry-blossom grove (no
  dedicated wutong trees were added).
- **Audio limits**: still mono 16 kHz synthesis, no positional 3D audio; music is one 6 s loop
  per realm; volume trims are keyboard-only (saved with the pilgrimage, no sliders); the mix was
  checked by state and synthesis tests, not by ear.
- **Persistence limits**: one save slot; saves position, progress and audio settings, not
  world-event state (the skirmish and creatures always run on session elapsed time). Reload and
  continue were verified in the exported web build in Chromium; other browsers were not tested.
- **Performance**: multi-thousand-triangle GLB props rely on visibility ranges; stage crowds are
  MultiMeshes updated only when the viewer is within 190 m. GPU frame rate was not measured.
- **Tests** cover deterministic world data, sky-life math, simulation rules, realm-life staging
  and audio synthesis; they are not full gameplay integration tests.
