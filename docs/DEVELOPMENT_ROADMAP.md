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

**Phase 2 status (implemented):** Added `mortal-buried-city` (sunken ceremonial court, moss-draped retaining walls, fractured bronze *ding*, twin Sanxingdui-style mask pillars, and spur trail linking to the Observatory), `mortal-sealed-necropolis` (tomb road with 6 chiseled-flat guardian statues, cliffside vault portal barred from within, and carved recessed threshold alcove), `mortal-ancient-aqueduct` (5-span ruined stone aqueduct with collapsed arch and dry bronze-sluice reservoir), reused nine-ring star-script blocks in Mortal Village masonry, plus `src/game/mortalLifeBuilder.ts` (`mortal-market-town` tea house/inn/stalls, rotating river waterwheel & fishing skiff at `mortal-river-pier`, and moving trade caravan cart linking Market ↔ Village ↔ Pier), and pulse-reactive `ANCIENT_CLUES` with Chronicle field notes. Enterable subterranean tomb interiors and the lost civilization's canon identity remain open.

## Phase 3 — Mythical creatures and living sky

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

**Phase 3 status (implemented):** Built pure ecology & bestiary state module (`src/game/mythicEcology.ts`) with distance-tiered LOD (`full` / `silhouette` / `dormant`) and lifecycle evaluators. Upgraded Qinglong and the Imperial Golden Dragon with multi-phase mist-emerge/sweep/coil/ascent cycles; expanded Fenghuang into paired *Feng* and *Huang* tandem flight with bough-hover phases and luminous feather drops; sculpted reactive Jade Qilins (`herb-hermitage` and `sanctuary-isle`) and a living **Baihu** (`xuan-spirit-market` western ridge, `sighting-baihu-ridge`) that pace calmly, regard peaceful pilgrims, bow to radiate Qi-restoring blessings on Spirit Pulse `[F]`, or fade into mist if rushed; added leaping Spirit Carp (`Jinli`), surfacing Abyssal Xuanwu in Yellow Springs mist, an Astral Void `Kun`, a distant migrating 7-bird crane V-formation, Four Symbols star constellations, and 7 Chronicle-tracked `MYTHIC_SIGHTINGS`. Full emergent predator/prey or flock-splitting AI remains out of scope.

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

**Phase 4 status (implemented):** Added modular `src/game/civilizationsBuilder.ts` and expanded `EXPLORATION_SITES` (19 sites across 5 realms) and `ANCIENT_CLUES` (13 regional clues across realms `0..4`, all shown in Chronicle `[J]` alongside a Five-Realms Atlas · 五界舆图): `spiritual-alchemy-court` (Jade Sect Archive Hall & bronze pill furnaces), `spiritual-sword-sect` (austere dark-slate Iron-Sword Ridge Pavilion distinct from Jade Sect), `xuan-spirit-market` (wandering-spirit lantern market), `xuan-memory-lake` (reflective spirit lake), `xuan-judgment-court` (Hall of the Soul Registry), `xuan-chained-peak` (Chained Abyssal Seal Mountain), `immortal-star-archive` (walkable floating Star-Archive Isle), and `divine-archives-w`/`divine-archives-e` (Silent Archives & Four-Directions Alignment). Removed a duplicate Xuan pier block from `worldBuilder.ts` and added `localStorage` auto-save/restore (`src/game/persistence.ts`).

**Non-Linear Continent & `Jiuhuan Chao` Expansion (implemented):** Widened playable bounds from `±74m` to `CONTINENT_HALF_WIDTH = 140` (~280m × 1,420m landmass on a 380m terrain mesh) with **26 `EXPLORATION_SITES`** and **19 `CONTINENTAL_ROUTES`** (`src/game/worldData.ts`, `src/game/continentBuilder.ts`), **18 `ANCIENT_CLUES`**, **9 `MYTHIC_SIGHTINGS`**, 4 outer updrafts, and 6 outer provinces (`mortal-east-terraces`, `mortal-west-pass`, `spiritual-east-beastwood`, `spiritual-west-cave`, `xuan-east-lantern-field`, `immortal-west-archipelago` with floating-island terrain skirt). Established **Nine-Ring Court · Jiuhuan Chao (九环朝)** as lost-civilization canon (ultimate disappearance kept open). Built an enterable subterranean `Jiuhuan Chao` Vault Sanctuary behind `mortal-sealed-necropolis`, autonomous roaming **4 Spirit Deer & 2 Celestial Foxes** (`src/game/continentEcology.ts`), and an interactive stylized SVG **Five-Realms Continent Map** (`src/components/ContinentMap.tsx`) inside Chronicle `[J]`.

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

**Phase 5 status (implemented):** Added pure autonomous event lifecycle module (`src/game/worldEvents.ts` + unit tests) and 3D renderer (`src/game/worldEventsSystem.ts`) running 4 independent cyclical events with `dormant` / `approach` / `peak` / `aftermath` phases and distance-tiered throttling: Mortal Lantern Procession, Spiritual Sect-Yao Boundary Flare, Xuan Abyssal Seal Surge (visibly shakes seal chains on `xuan-chained-peak`), and Immortal Astral Star-Fall, each leaving lingering visual aftermath traces.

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

**Phase 6 status (implemented):** Added pure atmosphere/weather/wind model (`src/game/atmosphere.ts` + unit tests) driving a zero-allocation 260-particle weather pool (`src/game/weatherParticles.ts`: `petal_drift`, `mist`, `spirit_rain`, `ember_drift`, `star_dust`), slow poetic sunlight warmth & fog breathing, wind sway across lanterns/pennants/cloth, and 3D Spatial Web Audio (`src/game/audio.ts`: `AudioListener` camera sync, rain noise bed, and 5 localized HRTF `PannerNode` emitters for Mortal Riverbend, Spiritual Waterfall, Mortal Market chimes, Yellow Springs, and Chained Abyssal Peak).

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
