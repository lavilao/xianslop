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

The current world data defines five macro-regions along a broad longitudinal valley with lateral plateaus and 10 branching exploration sites (`EXPLORATION_SITES` in `src/game/worldData.ts`):
- Mortal Valley: Z 560 to 280 (`mortal-river-pier`, `mortal-ancient-aqueduct`, `mortal-buried-city`, `mortal-sunken-observatory`, `mortal-sealed-necropolis`).
- Spiritual Mountain: Z 280 to 0 (`spiritual-herb-hermitage`).
- Xuan Abyss & Underworld: Z 0 to -280 (`xuan-soul-pier`).
- Shattered Immortal Cosmos: Z -280 to -560 (`immortal-sanctuary-isle`).
- Divine Apex: Z -560 to -860 (`divine-star-garden-w`, `divine-star-garden-e`).

The terrain (`groundHeightAt` across a 260m-wide valley floor with ±74m exploration corridor bounds), meandering route (`pathCenterXAtZ`), and height profile are defined in `src/game/worldData.ts`. Lateral trails and plateaus widen access to side ruins, river banks, piers, herb hermitages, and floating sanctuaries, though the macro-layout remains a continuous south-to-north pilgrimage rather than a multi-biome open-world continent.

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

**Not currently established**
- A populated market town, inns, workshops, or regional trade network across multiple mortal settlements.
- Enterable subterranean tomb interiors beyond the sealed portal threshold.
- Resolution of the lost civilization's identity or fate (kept intentionally unresolved per `WORLD_BIBLE.md`).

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

**Not currently established**
- A full sect campus with distinct functional districts and lived-in support infrastructure.
- A real sect-foot town or cultivation market.
- Multiple distinct sect cultures.
- Deep alchemy compounds, libraries, remote meditation caves or a broad spiritual-beast ecosystem.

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

**Not currently established**
- A developed ghost city, judgment court, memory lake or broader underworld society.
- A connected network of underground passages and abyssal territories.
- Systemic consequences of the ancient war.
- A simulated conflict with strategic or persistent outcomes.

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

**Not currently established**
- A functioning immortal city or surviving society.
- A celestial library, observatory, or broad navigable archipelago of independent floating islands.
- A broad population of living celestial species.

### Divine Apex

**Implemented scene content**
- Celestial colonnade, Nantianmen southern heavenly gate, flanking Heavenly Palaces, and three-tiered Lingxiao Baodian crowned with concave *wudian* imperial golden roofs.
- Twin raised white-jade Star-Lotus Gardens flanking the avenue (`divine-star-garden-w` / `divine-star-garden-e`, Z ~-720, X ±32).
- Eight herald figures, large ascension altar, beacon, and three celestial astrolabe rings above a drifting sea of clouds.

**Lore seeds**
- Divine Court and celestial guardians.
- The Eternal Soulstream.
- Ascension beyond the five regions.

**Not currently established**
- A substantial celestial city, archive, or populated living ecosystem.

## Cross-region systems and content

**Implemented**
- Subtle meandering Soulstream particle current (~2,400 drifting wisps elevated above the path that soften near the camera, without an opaque ribbon line) plus Spirit Pulse directional echo sparks toward the nearest undiscovered relic.
- Diegetic Journey-inspired presentation: Pilgrim Spirit Scarf (`pilgrimBuilder.ts`) featuring embroidered cloud runes whose luminance marks current Spirit Qi; minimal top-right utility glyphs and transient borderless calligraphy whispers on relic awakening and cultivation breakthroughs (`GameHud.tsx`), with Chronicle `[J]` and Pause `[Esc]` available on demand.
- Ambient spiritual motes, feather-spark drops, low-lying valley mist shaders (`createDriftingMistMaterial`), and region-calibrated atmospheric settings (HDR/SDR).
- Fifteen relic/inscription shrines distributed across the five regions and twelve spirit updraft locations.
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
  - Six Chronicle-tracked **Mythic Bestiary Sightings (`MYTHIC_SIGHTINGS`)** awakened via quiet proximity or Spirit Pulse `[F]` with custom harmonic overtone calls.
- Remains of giant Demon Gods and fallen Ancient Immortals, which are environmental landmarks rather than living creatures.

The inspected current source does **not** contain implemented living creatures for:
- Living Baihu (represented via Four Symbols constellation; not yet a terrestrial beast).
- Full cross-region ecosystem simulation (foraging, predator-prey territorial AI, dynamic flock splitting).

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
- src/game/xianxiaModels.ts
- src/game/organicGeo.ts
- src/game/mythicCreatures.ts
- src/game/livingWorld.ts
- src/game/soulStream.ts
- src/game/simulation.ts
- src/game/ThreeEngine.ts
- src/game/pilgrimBuilder.ts
- src/components/GameHud.tsx

Re-check the source before treating this inventory as current after substantial implementation changes.
