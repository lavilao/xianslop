# World Content Inventory and Expansion Catalogue

## Purpose

This document is the practical bridge between the world bible and the codebase. It records what is verifiably present in the current implementation, what is only partial, and what can be developed next.

It is not an exhaustive asset-by-asset technical audit. Re-check the source before making implementation claims, because the code can change.

## Status vocabulary

- **Implemented scene content:** the scene builder creates the object or group.
- **Animated scene content:** the object moves or animates, but may not be an autonomous simulation.
- **Implemented behavior:** code gives the entity meaningful behavior or state.
- **Lore-only seed:** a name or description appears in an inscription or comment, not necessarily as a world entity.
- **Proposed:** not found as implemented content in the inspected current source.

## Current world structure

The current world data defines five macro-regions across a **continuous non-linear continent** (`CONTINENT_HALF_WIDTH = 140`, ~280m east–west × 1,420m north–south) with **26 exploration sites (`EXPLORATION_SITES`)** linked by **19 continental spur and outer-loop routes (`CONTINENTAL_ROUTES`)** in `src/game/worldData.ts`:
- Mortal Valley: Z 560 to 280 (`mortal-river-pier`, `mortal-ancient-aqueduct`, `mortal-market-town`, `mortal-buried-city`, `mortal-sunken-observatory`, `mortal-sealed-necropolis`, plus outer provinces `mortal-east-terraces` and `mortal-west-pass`).
- Spiritual Mountain: Z 280 to 0 (`spiritual-alchemy-court`, `spiritual-herb-hermitage`, `spiritual-sword-sect`, plus outer provinces `spiritual-east-beastwood` and `spiritual-west-cave`).
- Xuan Abyss & Underworld: Z 0 to -280 (`xuan-spirit-market`, `xuan-memory-lake`, `xuan-soul-pier`, `xuan-judgment-court`, `xuan-chained-peak`, plus outer province `xuan-east-lantern-field`).
- Shattered Immortal Cosmos: Z -280 to -560 (`immortal-sanctuary-isle`, `immortal-star-archive`, plus outer floating isle `immortal-west-archipelago`).
- Divine Apex: Z -560 to -860 (`divine-archives-w`, `divine-archives-e`, `divine-star-garden-w`, `divine-star-garden-e`).

The terrain mesh (`worldBuilder.ts`, `380m` wide × `1,420m` long) supports broad east–west loops, stone trail markers along `outer_loop` connections (`src/game/continentBuilder.ts`), floating-island void skirts for outer Immortal isles, and an interactive stylized SVG **Five-Realms Continent Map** (`src/components/ContinentMap.tsx`) inside Chronicle `[J]`.

## Verified current content by region

### Mortal Valley

**Implemented scene content**
- Traditional Xianxia village dwellings (`buildTraditionalHouseGroup` in `src/game/xianxiaModels.ts`) with stone plinths, crimson timber posts, concave multi-eave tiled roofs (`buildChineseRoofGeo`), recessed mullioned paper lattice windows, and hanging paper lanterns.
- Stone village plaza flagstones, stone lanterns, sculpted gnarled plum-blossom trees (`buildGnarledTreeGeos`), and rice/tea terrace forms.
- A meandering valley river (`mortal-river-pier`, Z ~468, X +28) crossed by a stepped stone arch bridge (`buildStoneArchBridgeGroup`) beside a waterside tea pavilion and low-lying drifting river mist.
- A village gate and large ancient boundary war swords.
- Several Shendaoist shrine scenes, plus two quiet mortal onlookers gazing toward the sunken ruins and dry canal sluice.
- **Phase 2 Mortal Antiquity Ruins (`src/game/mortalAntiquityBuilder.ts`)**:
  - **Sunken Pre-Sect Ceremonial City (`mortal-buried-city`, Z ~432, X -44)**: Stepped sunken basalt courtyard, mossy fractured retaining walls, creeping roots, a fractured three-legged bronze *ding* cauldron, and twin monumental bronze-jade ceremonial mask pillars connected northward by worn flagstones to the observatory.
  - **Ancient Bronze-Jade Star Observatory (`mortal-sunken-observatory`, Z ~388, X -34)**: Stepped plaza, 8 standing and fractured bronze-jade pillars, carved jade stele, causeway stones, and rotating bronze armillary rings echoing the upper heavens.
  - **Tomb Road & Sealed Vault Gate (`mortal-sealed-necropolis`, Z ~336, X -38)**: Processional ridge avenue lined with 6 deliberately chiseled-flat guardian statues terminating at a cliffside basalt-and-bronze vault door clearly wedged shut by locking bars from within.
  - **Collapsed Hydraulic Aqueduct & Dry Reservoir (`mortal-ancient-aqueduct`, Z ~446, X +46)**: Five-span stone aqueduct arcade (including a collapsed center arch with fallen masonry) feeding a dry sunken reservoir terrace with toothed bronze sluice gates overlooking the riverbend.
  - **Reused-Stone Masonry**: Carved nine-ring star-script basalt blocks embedded sideways beneath newer Mortal Village walls (`Z ~510`) and bridge abutments (`Z ~468`).

**Animated scene content / behavior**
- Villagers and farmers move along short predefined paths.
- Preachers, shrine wheels, observatory armillary rings, drifting mist sheets, and floating scrolls have simple animation.
- **Interactive Pulse-Reactive Archaeological Clues (`ANCIENT_CLUES` in `src/game/worldData.ts`)**: Five environmental observations across Mortal Valley (reused village masonry, bronze mask *ding*, dry aqueduct sluice, chiseled-flat guardians, and inside-sealed tomb portal) whose etched nine-ring star-script tablets brighten softly on proximity and flare under Spirit Pulse `[F]`, logging field notes in the Chronicle `[J]` without altering the 15-relic tally or creating combat/quest clutter.

**Lore seeds**
- Shendaoist worship and longevity.
- A boundary conflict or older war.
- Mortal life existing over, beside, and reusing stones from an unnamed older civilization.
- Shared nine-ring star-script and bronze armillary/Bagua motifs linking mortal antiquity to the upper heavens.

- **Phase 2 Living Mortal Trade (`src/game/mortalLifeBuilder.ts`)**: Lantern-Crossroads Market Town (`mortal-market-town`, Z ~496, X -30) with tea house, inn, and awninged stalls; rotating wooden waterwheel and moored fishing skiff at Reed-Crossing Ferry (`mortal-river-pier`, Z ~468, X +38); moving trade caravan cart linking Market ↔ Village ↔ Pier; and a carved recessed Tomb Threshold Alcove framing the inside-sealed vault portal.

- **Non-Linear Outer Mortal Provinces & Enterable `Jiuhuan Chao` Vault (`src/game/continentBuilder.ts`)**:
  - **Cloud-Step Rice Hamlets (`mortal-east-terraces`, Z ~406, X +96)**: Outer eastern terraced paddies with dwellings and an autonomous roaming Celestial Fox.
  - **Jiuhuan Chao Outer Watchtower (`mortal-west-pass`, Z ~362, X -96)**: Remote border watchtower crowned by a slowly turning bronze astronomical ring.
  - **Enterable Subterranean `Jiuhuan Chao` Vault Sanctuary**: Behind `mortal-sealed-necropolis` (`Z ~336`), an enclosed basalt chamber housing a glowing bronze-jade Nine-Ring Orrery Table, Founder's Cenotaph, warm bronze braziers, and local point lighting.
  - **Canon name established**: **Nine-Ring Court · Jiuhuan Chao (九环朝)** (`LOST_CIVILIZATION_CANON`). Why its builders sealed their vault from within remains intentionally open.

### Spiritual Mountain

**Implemented scene content**
- Jade Sect gate and grand pavilion with layered concave *xieshan* roofs, flying upturned eaves, and timber soffits.
- Secondary watch pavilion and an eastern Herb & Elixir Hermitage (`spiritual-herb-hermitage`, Z ~165, X +32) reached across a stone arch bridge with a glowing bronze elixir cauldron.
- Gnarled jade pine trees and jointed multi-culm bamboo groves (`buildBambooClumpGeo`) with arched feathery leaf sprays.
- Two spirit waterfalls, floating sword array near the sect hall, and spiritual updraft locations.

**Animated scene content / behavior**
- Disciple figures perform simple training-like motions.
- Cultivators and Yao warrior figures are placed in animated duels.
- Spirit cranes fly in looping flock-like paths.

**Lore seeds**
- Jade Sect training and protection of mountain passes.
- Yao incursions from untamed peaks.
- Cultivation stages and spiritual resources.

- **Phase 4 Distinct Sect Districts (`src/game/civilizationsBuilder.ts`)**: Jade Sect Archive & Alchemy Court (`spiritual-alchemy-court`, Z ~198, X -34) with three bronze pill-refining furnaces and jade-glazed archive hall; Iron-Sword Ridge Pavilion (`spiritual-sword-sect`, Z ~112, X -36) built in austere dark slate to contrast distinctly with Jade Sect culture.

**Not currently established**
- Full sect-foot towns with active NPC economies or interior meditation caves.
- A broad autonomous spiritual-beast ecosystem beyond scripted/reactive sightings.

### Xuan Abyss and Underworld

**Implemented scene content**
- Giant swords along an ancient battlefield.
- Tattered banners and broken chariot wheels.
- Yellow Springs river vista, Naihe-style stone bridge, and lantern-lit western Soul Pier overlook (`xuan-soul-pier`, Z ~-140, X -28) facing the abyssal chasm.
- Ghost ferry boats, boatmen, and spider-lily clusters.
- Abyssal rift vista with dark spires and runic details shifted along the western abyssal edge.

**Animated scene content / behavior**
- Ferry boats travel along a predefined river segment.
- The river and abyss materials animate.
- Spirit cranes / soul-wisp-like figures appear near the Yellow Springs.
- Xian and Modao figures are represented in staged conflicts.

**Lore seeds**
- Xiandao and Modao rivalry.
- Souls traveling through Yellow Springs and Naihe Bridge.
- A Demon Abyss associated with a fallen star and broken heavenly structure.

- **Phase 4 Underworld & Abyssal Sites (`src/game/civilizationsBuilder.ts`)**: Wandering-Spirit Lantern Market (`xuan-spirit-market`, Z ~-78, X +38), Lake of Still Reflections (`xuan-memory-lake`, Z ~-114, X -28), Hall of the Soul Registry (`xuan-judgment-court`, Z ~-188, X +38), and Chained Abyssal Seal Mountain (`xuan-chained-peak`, Z ~-222, X -34) whose chains visibly vibrate during the autonomous Abyssal Seal Surge event. Duplicate pier geometry was removed from `worldBuilder.ts`.

**Not currently established**
- A connected subterranean cavern network beneath the battlefield or enterable judgment halls.
- Strategic persistent outcomes from the ancient Xiandao/Modao conflict.

### Shattered Immortal Cosmos

**Implemented scene content**
- Floating-island / asteroid terrain treatment suspended over a 360-degree deep astral void.
- Two ruined immortal palace courtyards and a gilded bell pavilion.
- An intact eastern Floating Sanctuary Isle (`immortal-sanctuary-isle`, Z ~-410, X +34) supported by tapered stone asteroid roots, crowned with a preserved white-jade pavilion and luminous ancient peach blossom tree.
- Drifting asteroid boulders, broken jade pillars, six monumental fallen Demon God & Ancient Immortal remains, and astral mantas.

**Animated scene content / behavior**
- Remains subtly bob and drift; astral mantas fly along closed looping splines around the void.

**Lore seeds**
- Godfall War.
- Nine Immortal Emperors / Sovereigns.
- Outer Demon Gods and Ancient Immortals.
- Shattered heavens and fallen cosmic beings.

- **Phase 4 Celestial Star-Archive Isle (`immortal-star-archive`, Z ~-468, X +34)**: Walkable floating plateau skirt matching the Sanctuary Isle, bearing an archive precinct and clue stele.

**Not currently established**
- A functioning populated immortal city or free-roaming archipelago beyond the main corridor plateaus.

### Divine Apex

**Implemented scene content**
- Celestial colonnade, Nantianmen southern heavenly gate, flanking Heavenly Palaces, and three-tiered Lingxiao Baodian crowned with concave *wudian* imperial golden roofs.
- Twin raised white-jade Star-Lotus Gardens flanking the avenue (`divine-star-garden-w` / `divine-star-garden-e`, Z ~-720, X ±32).
- Eight herald figures, large ascension altar, beacon, and three celestial astrolabe rings above a drifting sea of clouds.

**Lore seeds**
- Divine Court and celestial guardians.
- The Eternal Soulstream.
- Ascension beyond the five regions.

- **Phase 4 Silent Archives & Four-Directions Alignment (`divine-archives-w` / `divine-archives-e`, Z ~-668, X ±32)**: Twin imperial-roofed white-jade archive halls with Four Symbols cardinal alignment plinths.

**Not currently established**
- A populated celestial city or enterable palace interiors.

## Cross-region systems and content

**Implemented**
- Subtle meandering Soulstream particle current (~2,400 drifting wisps elevated above the path that soften near the camera, without an opaque ribbon line) plus Spirit Pulse directional echo sparks toward the nearest undiscovered relic.
- Diegetic Journey-inspired presentation: Pilgrim Spirit Scarf (`pilgrimBuilder.ts`) featuring embroidered cloud runes whose luminance marks current Spirit Qi; minimal top-right utility glyphs and transient borderless calligraphy whispers on relic awakening and cultivation breakthroughs (`GameHud.tsx`), with Chronicle `[J]` and Pause `[Esc]` available on demand.
- Ambient spiritual motes, feather-spark drops, low-lying valley mist shaders (`createDriftingMistMaterial`), and region-calibrated atmospheric settings (HDR/SDR).
- **Phase 5 Autonomous World Events (`src/game/worldEvents.ts` + `src/game/worldEventsSystem.ts`)**: Four independent cyclical events (`dormant` / `approach` / `peak` / `aftermath` with distance tiers & visible aftermath): Mortal Lantern Procession, Spiritual Sect-Yao Boundary Flare, Xuan Abyssal Seal Surge, and Immortal Astral Star-Fall.
- **Phase 6 Atmosphere, Weather, Wind & Journey-Inspired Procedural Audio (`src/game/atmosphere.ts`, `src/game/weatherParticles.ts`, `src/game/musicTheory.ts`, `src/game/audio.ts`)**: Rolling regional weather (`petal_drift`, `mist`, `spirit_rain`, `ember_drift`, `star_dust`), slow sunlight warmth/fog cycle, wind sway across lanterns/pennants/cloth, and a full Web Audio overhaul featuring a 3.2s stereo mountain convolution reverb, warm breathing multi-voice pad drone, adaptive pentatonic phrase scheduler (Guzheng silk plucks, breathy Xiao/Dizi flute with vibrato & chiff, Bianzhong bronze bells), multi-band glide wind, terrain-matched footsteps (`earth`/`stone`/`water`/`jade`/`void`), and 5 HRTF `PannerNode` emitters synced to the camera `AudioListener`.
- **Progress Persistence & Interactive Continent Atlas (`src/game/persistence.ts`, `src/components/StatusModal.tsx`, `src/components/ContinentMap.tsx`)**: Throttled & event-driven `localStorage` auto-save/restore (`soulstream_pilgrimage_progress_v1`), regional Field Notes rendered across all five realms (`18` clues in `ANCIENT_CLUES`), and an interactive stylized SVG **Five-Realms Continent Map (`五界舆图`)** inside Chronicle `[J]` plotting all 26 provinces, 19 `CONTINENTAL_ROUTES`, 15 relic shrines, 9 mythic sightings, `Jiuhuan Chao` canon summary, and the live pilgrim position.
- Fifteen relic/inscription shrines distributed across the five regions and sixteen spirit updraft locations (including 4 outer-continent updrafts).
- Procedural terrain, stratified karst spires, rocks, grass, sculpted architecture (`xianxiaModels.ts`), and organic Pilgrim robe/veil attire (`pilgrimBuilder.ts`).
- Pilgrim movement including walking, jumping, mid-air Cloud-Step unlocked at Foundation Establishment, gliding, dash, Spirit Pulse, and focus-based mouse camera controls (Pointer Lock with hover-look fallback).
- Cultivation-stage visual progression of the pilgrim.

**Important distinction**
- Relic shrines currently provide a fixed set of lore inscriptions and discovery tracking; they are not a complete archaeological or environmental investigation system.
- Several inhabitants, duels, and sky events (including the cyclical Distant Heavenly Tribulation lightning cycle on the remote Spiritual peak) are animated/scripted scene arrangements rather than autonomous simulation agents.
- Spirit cranes, astral mantas, Celestial Dragons, and Fenghuang follow closed spline flight paths rather than an autonomous reactive wildlife ecosystem.

## Mythical creature audit

The inspected current source contains:
- Yao warrior / spirit-beast figures used in staged encounters (`animated scene content`).
- Spirit cranes in terrestrial/underworld regions and astral mantas in the immortal void (`animated scene content` on closed spline loops).
- **Phase 3 Mythic Bestiary & Ecology (`src/game/mythicEcology.ts` + `src/game/mythicCreatures.ts`)**:
  - Two continuous 34-ring Chinese Celestial Dragons (*Long*): Qinglong over Spiritual Mountain waterfalls and the Imperial Golden Dragon above the Divine Court, driven by multi-phase lifecycle rhythms (mist emerge, soaring sweep, sacred coil, cloud ascent) and distance-tiered LOD (`full` -> `silhouette` -> `dormant`).
  - Two **paired Auspicious Fenghuang (*Feng* & *Huang*)** flying in tandem harmonic flight with sunrise soar, spiral, and sacred-bough hover phases plus drifting feather-spark motes (`animated/lifecycle scene content`).
  - Two sculpted **Jade Qilin** at the Spiritual Herb Hermitage and Unbroken Jade Sanctuary Isle (`implemented behavior`): calm meadow grazing, attentive head-turning on quiet approach, Qi-restoring Spirit Pulse `[F]` blessing bow, and graceful mist-fade retreat when rushed or dashed near.
  - School of leaping **Spirit Carp (*Jinli*)** arching over expanding water ripples at Reed-Crossing Ferry in Mortal Valley (`animated scene content`).
  - Monumental **Ancient Xuanwu** (ribbed carapace tortoise entwined with an abyssal serpent) surfacing gently in Yellow Springs mist (`animated scene content`).
  - Luminous **Astral Void *Kun*** gliding serenely beneath the Shattered Immortal archipelago alongside **Four Symbols celestial constellations** etched into the upper vault (`animated scene content`).
  - Living **Baihu** (`src/game/mythicCreatures.ts`, Z ~-84, X -24, `sighting-baihu-ridge`) with calm pacing, pilgrim regard, Qi-restoring Spirit Pulse bow, and mist-fade retreat when rushed, plus a distant **migrating 7-bird crane V-formation** crossing valley skies.
  - **Autonomous Roaming Wildlife (`src/game/continentEcology.ts` + `src/game/continentBuilder.ts`, `implemented behavior`)**: A herd of **4 Spirit Deer** roaming `spiritual-east-beastwood` and **2 Celestial Foxes** roaming `mortal-east-terraces` and `spiritual-west-cave`, featuring grazing/wandering/curious/fleeing mood steering, inter-agent separation, home-habitat soft leashing, and distance-tiered LOD.
  - Nine Chronicle-tracked **Mythic Bestiary Sightings (`MYTHIC_SIGHTINGS`)** awakened via quiet proximity or Spirit Pulse `[F]` with custom harmonic overtone calls.
- Remains of giant Demon Gods and fallen Ancient Immortals, which are environmental landmarks rather than living creatures.

The inspected current source does **not** contain implemented living creatures for:
- Full cross-region ecosystem simulation (predator-prey food webs, dynamic flock splitting across regions, persistent migration across load cycles).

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
- src/game/mortalAntiquityBuilder.ts
- src/game/mortalLifeBuilder.ts
- src/game/civilizationsBuilder.ts
- src/game/worldEvents.ts
- src/game/worldEventsSystem.ts
- src/game/atmosphere.ts
- src/game/weatherParticles.ts
- src/game/persistence.ts
- src/game/audio.ts
- src/game/xianxiaModels.ts
- src/game/organicGeo.ts
- src/game/mythicEcology.ts
- src/game/mythicCreatures.ts
- src/game/livingWorld.ts
- src/game/soulStream.ts
- src/game/simulation.ts
- src/game/ThreeEngine.ts
- src/game/pilgrimBuilder.ts
- src/game/continentEcology.ts
- src/game/continentBuilder.ts
- src/components/GameHud.tsx
- src/components/ContinentMap.tsx
- src/components/StatusModal.tsx

Re-check the source before treating this inventory as current after substantial implementation changes.
