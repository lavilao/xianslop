# Development Roadmap — World Expansion

## Guiding rule

Expand the world as a coherent place, not as a sequence of isolated decoration passes. Establish the geography and content architecture before filling every region with more objects.

This roadmap is a planning framework. It does not authorize implementation of unapproved changes.

## Phase 0 — Audit and design alignment

**Goal:** Establish a trustworthy picture of the current game and agree on the world model.

Tasks:
- Verify the current content inventory against the latest code.
- Inspect all world-generation, living-world, traversal, audio and rendering systems.
- Identify which systems are reusable and which are hard-coded to the current linear path.
- Compare continuous-landmass, separated-territories and hybrid geography models.
- Define a high-level world map with macro-regions, subregions, major landmarks, connections and optional exploration.
- Reconcile existing lore seeds without prematurely declaring uncertain details as canon.

Deliverables:
- Updated world bible.
- Annotated world geography proposal.
- Technical architecture proposal.
- Explicit list of approved and unresolved decisions.

Exit criteria:
- The user approves the overall geography direction.
- Major regions have a coherent relationship to one another.
- The agent can explain how the next content additions fit into that geography.

## Phase 1 — World geography and exploration foundations

**Goal:** Move beyond a single scenery corridor and create a world that can support meaningful exploration.

Potential work:
- Design a location / subregion data model.
- Support main routes, branches, vertical routes and optional destinations.
- Establish landmarks that are visible before they are reachable.
- Plan transitions between ordinary terrain and underworld, immortal or celestial territories.
- Define distance-based visibility, detail levels and activation for distant content.
- Create a coherent world-map representation, even if the player-facing UI remains minimal.

Do not merely add more scenery offsets around the existing centerline. Decide how terrain, traversal, landmarks and destinations relate.

## Phase 2 — Mortal antiquity and lost civilizations

**Goal:** Make the Mortal Realm feel older and more mysterious than its present-day settlements.

Potential vertical slice:
- One large ancient ruin complex in a geographically meaningful location.
- A recognizable approach and distant silhouette.
- Several environmental clues distributed through the site.
- Distinct architecture, materials, reliefs and symbols.
- Evidence that current inhabitants know only fragments of its past.
- At least one optional route or hidden space.
- A connection to another ancient site or symbol elsewhere in the world, without explaining the full mystery.

Expand afterward into a buried city, necropolis, observatory and ancient hydraulic network if the vertical slice establishes a compelling direction.

Exit criteria:
- The ruin reads as a place from a distinct lost culture, not a generic stone dungeon.
- It has a clear relationship to nearby settlements and terrain.
- The mystery is communicated visually and does not rely on an exposition dump.

## Phase 3 — Mythical creatures and living sky

**Status:** Partly started. The priority vertical slice (one Yunhe Long sighting and one Wutong Fenghuang sighting, each with a habitat, a cycle and distance activation) is implemented in `src/game/skyLifeData.ts` and `src/game/skyLife.ts`. Follow-up items below remain open, including sound cues and any migration or resting behaviour beyond the current cycles.

**Goal:** Make the world's skies, rivers and sacred habitats visibly inhabited by legendary beings.

Priority vertical slice:
- One distant celestial dragon sighting with a distinctive serpentine silhouette and graceful flight.
- One Fenghuang / celestial bird sighting with a clearly different silhouette, movement and visual language.
- Each creature has a meaningful habitat and route through the geography.
- Distant visibility and atmospheric scale are prioritized before close-up detail.
- The creatures are not combat encounters or static decorations.

Follow-up:
- Add Qilin and other terrestrial spiritual beasts.
- Develop the Four Symbols as a consistent mythological and visual system.
- Add migrations, nesting, resting, feeding or other appropriate behaviors.
- Connect creature sightings to weather, time, terrain or rare world events.

Exit criteria:
- The creatures can be recognized from a distance.
- Their motion and behavior make them feel alive.
- They appear in believable locations and do not simply loop beside the player.

## Phase 4 — Civilizations, sects and regional life

**Goal:** Make each region feel inhabited by cultures and institutions rather than isolated set pieces.

Potential work:
- Expand the mortal settlements and their trade routes.
- Develop the Jade Sect campus and its support town.
- Give other sects distinct visual identities and practices.
- Add hermitages, markets, medicine gardens, libraries and sanctuaries.
- Develop the underworld's settlements and rituals.
- Add surviving or abandoned communities in the immortal and divine regions.

Exit criteria:
- Settlements have a reason to occupy their location.
- Architecture reflects local culture and history.
- Inhabitants have visible routines and relationships to the environment.

## Phase 5 — Autonomous world events and ecological behavior

**Goal:** Make events happen independently of the pilgrim.

Potential work:
- Beast migrations and territorial encounters.
- Cultivator travel and distant duels.
- Sect patrols, processions and caravans.
- Tribulations, storms and spiritual phenomena.
- Event lifecycles: approach, escalation, resolution and aftermath.
- Persistence or environmental traces where appropriate.

Use distance-based simulation tiers so distant events remain inexpensive while close encounters can be more detailed.

Exit criteria:
- Events have clear visual storytelling.
- They can begin and end without player intervention.
- They sometimes change the environment or leave traces.
- They do not turn the pilgrim into a required combat participant.

## Phase 6 — Atmospheric and narrative refinement

**Goal:** Make each journey memorable through audiovisual composition.

Potential work:
- Regional weather and time-of-day variation.
- Ambient soundscapes and spatial audio.
- Music that responds to place, movement and rare events.
- Wind response in vegetation, cloth, clouds and particles.
- Lighting and atmospheric transitions.
- Carefully paced moments of silence and visual revelation.

Exit criteria:
- Each region has a recognizable sound and atmosphere.
- Major discoveries are supported by composition, light and audio rather than UI notifications alone.
- The world remains readable and performant.

## Technical workstreams that cut across phases

### Content architecture
Prefer structured definitions for locations, landmarks, creatures, events and routes. Keep world content modular and data-driven where this improves iteration.

### Rendering and performance
Use instancing, shared geometry and materials, distance-based detail and update throttling. Separate distant silhouettes from nearby detailed models. Avoid simulating every creature at full cost at all times.

### World simulation
Represent meaningful behavior explicitly. Distinguish static decoration, simple animation, autonomous agents and event systems. A looping transform is not equivalent to an ecosystem.

### Traversal and discovery
Design locations around what the player can see, how they approach, what movement is required and what optional paths reveal. New cultivation abilities should open new experiential routes.

### Quality assurance
Maintain tests for deterministic world data and simulation invariants. Validate that new content does not break terrain continuity, movement, visibility, performance or accessibility.

## First recommended vertical slices

After Phase 0 and approval of the geography model, the most expressive early slices are:

1. **A mysterious ancient mortal ruin:** demonstrate scale, archaeology, environmental clues and optional exploration.
2. **A distant dragon and Fenghuang encounter:** demonstrate mythic sky life, recognizable silhouettes, movement and rarity.
3. **A living regional journey:** connect one settlement, one natural landmark, one optional destination and one autonomous event.

These slices test the game's identity better than adding dozens of unrelated props.

## Definition of done for any roadmap item

A task is complete only when:
- It satisfies the approved design intent.
- It fits the geography and existing lore.
- Its implementation status is accurately described.
- Acceptance criteria are verified in the running game or through relevant automated tests.
- Performance has been considered.
- The relevant design documentation is updated.

## Godot 4 rewrite (implemented)

**Status:** The game has been rewritten in Godot 4.8 under `godot/`. The pilgrimage corridor,
the five realms, the soul stream, the two sky-life cycles, relic shrines, updrafts, the Cloud-Top
Palace landmark and the full movement/progression simulation are ported and covered by headless
tests (1190 checks). CC0 architecture, creature and prop models are integrated for the world's
look. See `docs/GODOT_REWRITE.md` and `godot/README.md` for the exact status, and
`godot/CREDITS.md` for model and font licences.

The living world and audio pass is also implemented: all 15 stage pads carry their staged
vignettes with figures and motion, roadside villagers, sect drill formations, ten duels and four
soul-ferry boats are in place, the Fenghuang is a procedural vermilion firebird, and all audio
is synthesised in code with an M mute toggle. See `docs/GODOT_REWRITE.md`.

The follow-up pass chosen by the user is implemented: save/continue persistence; five
procedural music loops cross-faded per realm plus music and effects volume keys; a hybrid world
structure with the Wutong Grove open pocket reachable off the Mortal road and a place-discovery
toast; an autonomous Xuan roadside skirmish with gather, clash, aftermath and rest phases and a
left-behind banner and scorch mark; a procedural Qingyan Qilin that grazes and prances on the
Spiritual hillside; richer humanoid figure meshes; a Fenghuang flight call; and a synced
`docs/WORLD_CONTENT.md`.

The reactive pass is also implemented: the save now includes the volume trims and mute flag and
is restored on continue (verified in the exported web build across a page reload); the realm
shortcut warps with `warp_to_place` and keeps relics, places and stage; three roadside figures
(Shendao preacher, Jade Sect sentinel, astral scholar) open short dismissable dialogue on
approach; the Xuan skirmish notices and escalates when the pilgrim comes close and its outcome
changes from `fall` to `flee`; and the Qingyan Qilin notices and flees from a close pilgrim.

The creature / place / feel pass is also implemented: the Yunhe Long is now a serpentine body
of 46 animated segments with gold fins, a procedural head and four clawed limbs; the Wutong
Fenghuang nests and preens in a built nest between flights; the Qingyan Qilin grazes beside a
ring of jade stones (Qilin's Rest) and a jade chime plays when it notices the pilgrim. Two more
open pockets join the Wutong Grove: the Starfall Terrace, a lost mortal observatory east of the
Mortal road (pillar avenue, seven standing stones with defaced guardians, bronze gnomon, sealed
bronze door, hidden hollow with a star shard, leaning tower), and the Lantern Field, a still
pool bridged over the Xuan chasm (rimmed pool, registry gate, steles, mirror slab, 30 soul
lanterns). Places are now data-driven in `WorldData.PLACES`. The pilgrim gained swinging
sleeved arms, a glide spread, landing squash and take-off stretch, with a small camera field of
view kick. Audio gained 10 s music loops, an 8 s wonder layer triggered by discoveries, six new
externals-free one-shots (16 total including a dragon call and Qilin chime), a positional 3D
voice pool for those two calls, and Music/Effects volume sliders in the pause menu; cloud cover,
sun, ambient light and fog now breathe slowly. Four more figures speak (seven in total across
all five realms) and continuing a save no longer shows stale toasts.

The gap-closing pass is implemented on top: three covered interiors can be entered on foot —
the hollow ground room of the Leaning Tower at Starfall Terrace (doorway, ceiling, spiral
stair, pedestal and armillary glow, leaning upper shaft), the open-front Registry Shrine at
Lantern Field (pillars, roof, beams, altar with glowing registry stele, banners and sconces)
and the rock-hewn Grove Grotto at Wutong Grove (closed chamber, stone lamp table, pool and
crystals); each has a levelled floor pad in the terrain and an interior light, and the grove
ring was cleared at the grotto entrance. The pilgrim's dash and landing poses now linger and
freeze when paused, the glow material keeps its vertex tints (lanterns, crystals and interior
lights are coloured instead of clipping white), headless runs with the Dummy audio driver skip
starting voices so the main scene quits with no leaked objects, and the exported web build uses
`godot/web/shell.html` with an "Enter the pilgrimage" click gate so audio starts after a user
gesture and the browser console is clean. Headless tests now number 841; all three covered
rooms, the playing audio voices and the pose details are verified in the exported web build
(see `docs/GODOT_REWRITE.md` for the recorded states and screenshots).

The solid-world polish pass is implemented on top: the world now builds a Godot physics
collision layer (one StaticBody3D, about 153 box/cylinder shapes) covering the three covered
interiors (matching walls, door jambs, pillars, altars, pedestals and furniture, with open
doorways), the Lantern Field pool rim, the Starfall standing stones and every landmark placed
through WorldBuild._prop (buildings, gateways with passable posts, open pavilions, trees,
lanterns). SimState resolves the pilgrim's capsule against Godot's space state each step with
X/Z wall sliding, and the follow camera casts a ray to the wall so it no longer clips through
geometry; the ground clamp runs after the wall ray. Seven new CC0 models were added and 32
data-driven prop sites placed across the realms: a courtyard compound and tea house in the
Mortal village, stone lanterns and hanging lantern clusters on the roads and at gates, stone
pagoda lanterns at Starfall, the Xuan causeway and the Divine processional way, and eight
bamboo stands on Spiritual Mountain; lit lantern sites carry a small warm OmniLight3D. Headless
tests now number 1114 (new model, prop-site and real-physics collision checks); the exported web
build reports 153 colliders, stops the pilgrim at the courtyard wall, pulls the camera to 2.8 m
inside the tower and renders the new props (see `docs/GODOT_REWRITE.md` for states and
screenshots).

The ground-collision and bridge pass is implemented on top of the solid-world pass: the visible
terrain now has a matching Godot concave collision mesh on ground layer 2 (same grid as the
terrain mesh), and a downward physics ray supplies the pilgrim's floor, so walls slide as before
while the pilgrim stands on real ground colliders. A step-rise limit blocks near-vertical faces.
Invisible 36 m thick physics boundary masses follow the corridor edges and close both ends of
the road, backing up the soft clamp. A shallow rill now cuts across the Starfall approach
avenue at Z 360, and the CC0 Grab3D stone bridge spans it: the deck is a ground-layer box flush
with both banks, railings and four approach wing kerbs are wall-layer boxes, and the avenue's
middle pillars were removed for the crossing. Movement uses continuous capsule sweeps
(`cast_motion`) plus overlap tests so thin railings cannot be tunnelled on slow frames and
contact is reached instead of stalling. Headless tests now number 1132 (terrain ray, bridge deck
ray, simulated end-to-end crossing, railing stop, boundary fence and below-surface recovery are
new); the exported web build was walked from the west approach over the bridge to the east
bank, tested sideways against the railings and walked into the corridor edge.

The Jade Mirror Garden pass is implemented on top of the bridge pass: a fourth open pocket
west of the Spiritual Mountain road at Z 200 (74 m reach). A plaster moon gate opens onto a
level flagstone court built around a CC0 lotus pond and water pavilion, arched bridge, blossom
plum trees, bamboo, scholar stones, rockery, stone bench and four lit standing lanterns; four
koi circle the pond water, seven incense smoke puffs rise from a stone burner on a slab, and
two bonsai pots and a small koi basin sit at the court edge. The garden is a data-driven place
in `WorldData.PLACES` with a discovery toast, and its moon gate, walls, pond rim and props are
Godot physics colliders (the gate opening is walkable). Twelve new CC0 models were added: ten
from 3dassets.dev (lotus court, moon gate, straight wall, garden lantern, incense burner,
rockery, scholar stone, bench, plum tree, bamboo clump), converted from quantized glTF
accessors with `godot/tools/dequant_glb.py`, plus a Grab3D bonsai pot and koi basin. Headless
tests now number 1190; the exported web build walks through the moon gate, fires the Jade
Mirror Garden discovery, stops at the pond rim and renders the court (see
`docs/GODOT_REWRITE.md` for states and screenshots).

Still open after the rewrite: touch controls, dialogue for the remaining vignette figures,
quests, deeper furnishing or NPCs inside the authored rooms, enterable versions of the
imported temple/pavilion buildings, richer terrain physics (per-surface materials, sliding on
steep slopes, separately authored cliff colliders), GPU performance measurements, richer
skirmish or creature behaviours, adaptive music per place, and the wider expansion phases above.
