# World Content Inventory and Expansion Catalogue

## Purpose

This document is the practical bridge between the world bible and the codebase. It records what is verifiably present in the current implementation, what is only partial, and what can be developed next.

It is not an exhaustive asset-by-asset technical audit. Re-check the source before making implementation claims, because the code can change.

> **Current implementation (December 2026):** the game now lives in `godot/` (Godot 4.8,
> GDScript). The Godot world data is in `godot/scripts/world_data.gd`, the simulation in
> `sim_state.gd`, living world in `realm_life.gd`, sky life in `sky_life.gd`, audio in
> `audio_synth.gd` / `audio_director.gd`, and persistence in `save_game.gd`. The inventory below
> describes the earlier TypeScript prototype (`src/`) and its expansion catalogue; see
> `docs/GODOT_REWRITE.md` for the exact Godot status. Godot-specific additions not in the
> TypeScript prototype:
> - all 15 stage pads populated with figures and motion, roadside villagers (8), sect drill
>   formations (2), duels (10), soul-ferry boats (4), banners, beacons and motes;
> - procedural vermilion-and-gold Wutong Fenghuang (replaces the tinted peacock) with a flight
>   call and a reachable roost: the Wutong Grove open pocket in Mortal Valley (Z 430, west);
> - procedural Qingyan Qilin on the Spiritual hillside (Z 152, east) that grazes and prances,
>   notices a pilgrim within 24 m and flees from one within 15 m;
> - reactive Xuan roadside skirmish at Z -62 (gather, clash, aftermath with banner and scorch,
>   rest; 72 s loop) that notices and escalates when the pilgrim comes within 18 m, with the
>   outcome changing from `fall` to `flee`;
> - seven dialogue figures across all five realms (Shendao preacher at Z 507.7, bell keeper at
>   the Mortal bell ruin, Jade Sect sentinel at Z 262.1, drill instructor at the Spiritual drill
>   pad, Yellow Springs boatman at the Xuan ferry, astral scholar at Z -312.5, empty-throne
>   herald at the Divine throne ruin) with seal portrait, name, role and three dismissable lines
>   each;
> - two more open-pocket places beside the Wutong Grove: **Starfall Terrace** (Mortal, Z 360,
>   east; procedural lost-observatory ruin with pillar avenue, standing stones, bronze gnomon,
>   sealed bronze door, hidden star-shard hollow and leaning tower) and **Lantern Field** (Xuan,
>   Z -208, west; still pool bridged over the chasm with registry gate, steles, mirror slab and
>   30 drifting lanterns). Places are data-driven in `WorldData.PLACES`; the lost civilisation's
>   identity, age and fate remain unresolved;
> - serpentine Yunhe Long: 46 animated body segments with gold fins, procedural head, four
>   clawed limbs and a pearl; a positional dragon call when it enters its crossing. The Wutong
>   Fenghuang now nests for 12 s after landing, then preens before flying, in a built nest;
> - Qilin's Rest: a ring of six jade stones beside the Qingyan Qilin's grazing ground, and a
>   positional jade chime when the Qilin notices the pilgrim.
> - three covered interiors the pilgrim can enter on foot and are solid inside: the
>   Leaning Tower ground room at Starfall Terrace (hollow ring wall with doorway, spiral stair,
>   pedestal with star shard and armillary rings, wall light slits), the Registry Shrine at
>   Lantern Field (open-front roofed hall with altar, glowing registry stele, banners and
>   sconces) and the Grove Grotto at Wutong Grove (rock-hewn chamber with lamp table, pool and
>   glowing crystals). Each levels its own floor pad; the sealed Starfall door stays closed and
>   the imported temple/pavilion models remain exterior scenery;
> - solid world: Godot physics colliders for the covered interiors, landmark buildings, gateways
>   (passable posts), open pavilions, trees, lanterns, the Lantern Field pool rim and the Starfall
>   standing stones, with pilgrim wall sliding and camera collision; the ground itself is now a
>   real Godot concave collision mesh built from the same grid as the visible terrain, so the
>   pilgrim stands on physics ground (the floor is a downward ray on ground layer 2), a steep
>   step-rise limit stops near-vertical faces, and invisible 36 m thick boundary masses along the
>   corridor edges and at both ends of the road back up the soft clamp so the pilgrim cannot
>   leave the map;
> - **Starfall stream bridge**: a shallow rill (3.3 m deep, with a water ribbon and bank
>   boulders) cuts north-south across the lost observatory's approach avenue at Z 360 (local
>   x -28), and the CC0 stone bridge carries the avenue across it. The deck is a ground-layer
>   collider flush with both banks; side railings and four approach wing walls are wall-layer
>   colliders; the middle avenue pillars were removed for the crossing. The pilgrim walks from
>   the Mortal road east along the avenue, over the bridge, and on to Starfall Terrace;
> - **Jade Mirror Garden** (玉镜园): a fourth open pocket, west of the Spiritual Mountain road at
  Z 200 (74 m reach). A plaster moon gate in a wall opens onto a level flagstone court built
  around a CC0 lotus-pond and water pavilion with arched bridge, lotus clusters, floating
  water lanterns, rockery, bamboo and plum trees in blossom. Added are four lit standing
  stone garden lanterns, a stone bench, two scholar stones, a rockery outcrop, two bonsai pots,
  a small koi basin, and an incense burner on a low slab that sends up seven slow smoke puffs.
  Four koi circle the open pond water. The garden is a named place in `WorldData.PLACES` with
  a discovery toast; its moon gate, walls, pond rim and props are solid colliders and the pond,
  pavilion and bridge are scenery (not enterable). Ten 3dassets.dev models were converted from
  quantized glTF accessors with `godot/tools/dequant_glb.py`; the bonsai pot and koi basin are
  from Grab3D;
- new CC0 prop sites (32): a courtyard compound and tea house on the east bank of the Mortal
>   village, stone lanterns along the mortal and divine roads, stone pagoda lanterns at the
>   Starfall approach, Xuan causeway and Divine processional way, hanging lantern clusters at the
>   village paifang, tea house, wayside pavilion, Registry Shrine and Divine gate, and eight
>   bamboo stands on the Spiritual flanks; several lanterns carry a small warm light; the seventh
>   new model, the Grab3D stone bridge, is placed at the Starfall rill crossing rather than in
>   `PROP_SITES` (it needs custom deck, railing and wing colliders);
> - five procedural realm ambience beds, five realm music loops, an 8 s wonder layer, sixteen
>   one-shots (including positional dragon call and Qilin chime), M mute, music/effects volume
>   keys and pause-menu sliders;
> - JSON save/continue persistence (autosave on relic, place, breakthrough, realm, pause,
>   title, victory, volume/mute keys and realm shortcuts), including music/effects trims and
>   mute; verified across a page reload in the exported web build.

## Status vocabulary

- **Implemented scene content:** the scene builder creates the object or group.
- **Animated scene content:** the object moves or animates, but may not be an autonomous simulation.
- **Implemented behavior:** code gives the entity meaningful behavior or state.
- **Lore-only seed:** a name or description appears in an inscription or comment, not necessarily as a world entity.
- **Proposed:** not found as implemented content in the inspected current source.

## Current world structure

The current world data defines five macro-regions along a longitudinal pilgrimage:
- Mortal Valley: Z 560 to 280.
- Spiritual Mountain: Z 280 to 0.
- Xuan Abyss & Underworld: Z 0 to -280.
- Shattered Immortal Cosmos: Z -280 to -560.
- Divine Apex: Z -560 to -860.

The terrain, path centerline and height profile are primarily defined in src/game/worldData.ts. The path is a single winding centerline generated by pathCenterXAtZ. Much of the world is placed relative to that centerline. This is a useful prototype structure, but it is not yet a fully connected open geography with a network of explorable routes.

## Verified current content by region

### Mortal Valley

**Implemented scene content**
- A line of traditional village houses.
- Stone lanterns along part of the path.
- Plum-blossom trees.
- Rice and tea terrace forms.
- Stone path slabs, grass and roadside boulders.
- A village gate and a set of large battlefield swords near the boundary.
- Several Shendaoist shrine scenes.

**Animated scene content / behavior**
- Villagers and farmers move along short predefined paths.
- Preachers, shrine wheels and floating scrolls have simple animation.

**Lore seeds**
- Shendaoist worship and longevity.
- A boundary conflict or older war.
- Mortal life existing beneath spiritual institutions.

**Not currently established**
- A substantial ancient mortal city or civilization with a coherent ruin network.
- A necropolis, ancient observatory or large forgotten infrastructure network.
- A populated market town, trade network or multiple distinct mortal settlements.
- A functioning historical mystery with connected clues.

### Spiritual Mountain

**Implemented scene content**
- Jade Sect gate and large courtyard pavilion.
- Secondary watch pavilion.
- Jade pine trees and extensive bamboo groves.
- Two spirit waterfalls.
- Floating sword array near the sect hall.
- Spiritual updraft locations.

**Animated scene content / behavior**
- Disciple figures perform simple training-like motions.
- Cultivators and Yao warrior figures are placed in animated duels.
- Spirit cranes fly in looping flock-like paths.

**Lore seeds**
- Jade Sect training and protection of mountain passes.
- Yao incursions from untamed peaks.
- Cultivation stages and spiritual resources.

**Not currently established**
- A full sect campus with distinct functional districts and lived-in support infrastructure.
- A real sect-foot town or cultivation market.
- Multiple distinct sect cultures.
- Herb gardens, alchemy compounds, libraries, remote meditation sites or a substantial forbidden forest.
- A broad spiritual-beast ecosystem.

### Xuan Abyss and Underworld

**Implemented scene content**
- Giant swords along an ancient battlefield.
- Tattered banners and broken chariot wheels.
- Yellow Springs river vista.
- Naihe-style stone bridge.
- Ghost ferry boats and boatmen.
- Spider-lily clusters.
- Abyssal rift vista with dark spires and runic details.

**Animated scene content / behavior**
- Ferry boats travel along a predefined river segment.
- The river and abyss materials animate.
- Spirit cranes / soul-wisp-like figures appear near the Yellow Springs.
- Xian and Modao figures are represented in staged conflicts.

**Lore seeds**
- Xiandao and Modao rivalry.
- Souls traveling through Yellow Springs and Naihe Bridge.
- A Demon Abyss associated with a fallen star and broken heavenly structure.

**Not currently established**
- A developed ghost city, judgment court, memory lake or broader underworld society.
- A connected network of underground passages and abyssal territories.
- Systemic consequences of the ancient war.
- A simulated conflict with strategic or persistent outcomes.

### Shattered Immortal Cosmos

**Implemented scene content**
- Floating-island / asteroid terrain treatment.
- Two ruined immortal palace courtyards.
- A gilded bell pavilion.
- Drifting asteroid boulders and broken jade pillars.
- Six large dead Demon God / titan remains with distinct sculptural variants.

**Animated scene content / behavior**
- Titan remains subtly bob and rotate.
- Astral mantas fly in looping paths around the region.

**Lore seeds**
- Godfall War.
- Nine Immortal Emperors / Sovereigns.
- Outer Demon Gods.
- Shattered heavens and dead divine beings.

**Not currently established**
- A functioning immortal city or surviving society.
- A celestial library, observatory, living garden or intact sanctuary.
- A broad population of living celestial species.
- A navigable network of floating islands and connected optional routes.

### Divine Apex

**Implemented scene content**
- Celestial colonnade.
- Eight herald figures.
- Large ascension altar and beacon.
- Three celestial astrolabe rings.

**Lore seeds**
- Divine Court and celestial guardians.
- The Eternal Soulstream.
- Ascension beyond the five regions.

**Not currently established**
- A substantial celestial city, archive, garden or network of destinations.
- A broader celestial population or living ecosystem.

## Cross-region systems and content

**Implemented**
- Soulstream spline and approximately 2,400 moving stream particles.
- Ambient spiritual motes and particle effects.
- Fifteen relic/inscription shrines distributed across the five regions.
- Twelve spirit updraft locations.
- Procedural terrain, karst mountain spires, rocks, grass and region-dependent atmospheric settings.
- Pilgrim movement including walking, jumping, gliding, dash and Spirit Pulse.
- Cultivation-stage presentation and visual evolution of the pilgrim.

**Important distinction**
- Relic shrines currently provide a fixed set of lore inscriptions and discovery tracking; they are not a complete archaeological or environmental investigation system.
- Several inhabitants and duels are animated scene arrangements, not a general-purpose autonomous population or event simulation.
- Spirit cranes and astral mantas are valuable beginnings, but looping paths do not yet constitute a complete wildlife ecosystem.

## Mythical creature audit

The inspected current source contains:
- Yao warrior / spirit-beast figures used in staged encounters.
- Spirit cranes in the terrestrial and underworld regions.
- Astral mantas in the immortal region.
- Remains of giant Demon Gods, which are dead environmental landmarks rather than living creatures.

### Sky life (implemented)

`src/game/skyLifeData.ts` and `src/game/skyLife.ts` add two autonomous sky creatures. Their state comes from elapsed time and habitat only, never from the player.

- **Yunhe Long (云河蛟龙)** — Spiritual Mountain. A serpentine Chinese celestial dragon, about 70 m long with antlers, whiskers, mane, four limbs and a drifting pearl. It crosses a fixed aerial route over the valley (Z 248 to 42) on a 150 s cycle: 66 s crossing, then 84 s absent. It fades in and out at the cloud ends of the route. It is a fully procedural mesh: instanced body segments and dorsal fins, animated limbs and a sculpted head.
- **Wutong Fenghuang (梧桐凤凰)** — Mortal Valley. A celestial bird roosting in an old wutong grove on the hillside west of the road (Z 430, 55 m off the path). The grove is new habitat geometry (six wutong trees). On a 104 s cycle the bird perches for 30 s, flies a 48 s loop that climbs over the hillside with terrain clearance, then perches again. Wings fold on the perch and spread in flight; the tail carries five eye-tipped plumes.
- Distance activation: a creature rig is hidden and not animated when the viewer is more than ~150-230 m from its habitat. Both use shared geometry and materials and add about 20 draw calls in total.
- Not implemented: audio cues, nesting or feeding, migration between habitats, reaction to the pilgrim, Qilin, Four Symbols or any other living mythical species. The creatures are non-interactive and cannot be attacked.

Still **not** implemented as living creatures:
- Qilin.
- Qinglong, Zhuque, Baihu or Xuanwu as living beings.
- A broader set of region-specific mythic megafauna.

A comment describing a dragon-horn-shaped architectural beam is not a dragon creature. Do not count decorative motifs as bestiary content.

## High-value content expansion catalogue

The items below are proposals. They need geographic placement, visual identity, scale and a reason to exist in the world before implementation.

### Mortal civilization and mystery
- Buried city with several visible districts and partially accessible interiors.
- Ancient ceremonial compound with monumental gates, masks and unusual statues.
- Tomb road and underground necropolis.
- Star observatory and celestial alignment structures.
- Ruined hydraulic network: canals, reservoirs, aqueducts and water-control mechanisms.
- Ancient road and bridge network connecting present-day settlements.
- Murals, writing, statues and repeated symbols that create a mystery across multiple sites.

### Mortal life and culture
- Market town, tea houses, inns, workshops and merchants.
- River crossings, ferry landings, fishing villages and water mills.
- Seasonal farming activity, festivals, processions and local ceremonies.
- Traders and travelers moving between settlements.
- Newer shrines and houses built into or from older ruins.

### Spiritual Mountain
- Sect foot-town and cultivation market.
- Distinct sect districts: sword practice, alchemy, medicine, archives and meditation.
- Spiritual herb gardens and medicinal forests.
- Forbidden forest and beast territories.
- Caves of enlightenment and remote hermitages.
- High mountain bridges, suspended temples and cloud-sea paths.

### Xuan and the underworld
- Ghost settlement and markets.
- Soul registry, judgment architecture and memory lake.
- Dead forest and lantern fields.
- More river routes, ferries and crossings.
- Abyssal chains, sealed temples, corrupted caverns and abandoned fortresses.

### Immortal cosmos
- Floating archipelago with connected traversal routes.
- Celestial library and star observatory.
- Intact immortal garden and sacred tree.
- Ruined city districts and broken bridges.
- Living species adapted to the void and celestial currents.

### Divine Apex
- Celestial city and gates.
- Archives, silent palaces and observatories.
- Star gardens, lakes and monumental trees.
- Landmarks that visually connect the heavens to lower regions.

### Mythic wildlife and events
- Long dragons following rivers, cloud seas and mountain ranges.
- Fenghuang / celestial birds migrating, nesting and soaring above sacred places.
- Qilin and other elusive terrestrial spiritual beasts.
- Four Symbols in myth, art, astronomy and possibly living form.
- Celestial deer, fox spirits, dragon carp, ancient turtles, spirit whales and region-specific Yao.
- Beast migrations, territorial interactions, distant duels, tribulations, ceremonies and rare sky events.

## Content acceptance checklist

A new major location or creature should answer the following:

1. Where is it, and how does it relate to neighboring geography?
2. What makes its silhouette and visual identity recognizable from a distance?
3. Why does it belong in this region's ecology, history or culture?
4. What can the pilgrim see from afar, during approach and at close range?
5. Is it static, animated, interactive or autonomous? State the actual level of implementation.
6. Does it create a discovery, mood or world-building experience beyond decoration?
7. What performance strategy makes it viable at multiple distances?
8. Does it preserve the game's non-combat pilgrimage identity?

For a mythical creature, additionally define habitat, locomotion, behavior, rarity, migration and reactions to the world.

For a historical ruin, additionally define its age relative to current settlements, visible evidence, unknowns, reuse by current inhabitants and clues that connect it to other sites.

## Primary source files

The primary files inspected for this inventory are:
- src/game/worldData.ts
- src/game/worldBuilder.ts
- src/game/livingWorld.ts
- src/game/soulStream.ts
- src/game/simulation.ts
- src/game/ThreeEngine.ts
- src/game/pilgrimBuilder.ts

Re-check the source before treating this inventory as current after substantial implementation changes.
