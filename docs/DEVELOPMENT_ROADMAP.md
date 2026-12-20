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

**Phase 2 status (implemented):** Added `mortal-buried-city` (sunken ceremonial court, moss-draped retaining walls, fractured bronze *ding*, twin Sanxingdui-style mask pillars, and spur trail linking to the Observatory), `mortal-sealed-necropolis` (tomb road with 6 chiseled-flat guardian statues and cliffside vault portal barred from within), `mortal-ancient-aqueduct` (5-span ruined stone aqueduct with collapsed arch and dry bronze-sluice reservoir), reused nine-ring star-script blocks in Mortal Village masonry, and 5 pulse-reactive `ANCIENT_CLUES` with Chronicle field notes.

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

**Phase 3 status (implemented):** Built pure ecology & bestiary state module (`src/game/mythicEcology.ts`) with distance-tiered LOD (`full` / `silhouette` / `dormant`) and lifecycle evaluators. Upgraded Qinglong and the Imperial Golden Dragon with multi-phase mist-emerge/sweep/coil/ascent cycles; expanded Fenghuang into paired *Feng* and *Huang* tandem flight with bough-hover phases and luminous feather drops; sculpted reactive Jade Qilins (`herb-hermitage` and `sanctuary-isle`) that graze calmly, regard peaceful pilgrims, bow to radiate Qi-restoring blessings on Spirit Pulse `[F]`, or fade into mist if rushed; added leaping Spirit Carp (`Jinli`) in the Mortal Riverbend, surfacing Abyssal Xuanwu in Yellow Springs mist, an Astral Void `Kun` beneath Shattered Immortal Isles, Four Symbols star constellations, and 6 Chronicle-tracked `MYTHIC_SIGHTINGS`.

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
