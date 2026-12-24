# Credits and licences — Soulstream: Five Realms (Godot 4 rewrite)

## Engine

- **Godot Engine 4.8** — MIT licence — https://godotengine.org

## 3D models (all CC0 1.0, no attribution required)

Downloaded from **mint.gg** (`https://mint.gg/free-3d-models/<slug>`, CC0 1.0):

| File | Source slug | Used for |
| --- | --- | --- |
| `chinese-paifang-archway.glb` | `chinese-paifang-archway` | Mortal village gate, Xuan gateway |
| `ancient-chinese-house.glb` | `ancient-chinese-house` | Mortal village houses |
| `chinese-pagoda.glb` | `chinese-pagoda` | Spiritual Mountain pagoda, Xuan ruined pagoda, Immortal island pagoda |
| `chinese-garden-pavilion.glb` | `chinese-garden-pavilion` | Wayside pavilions, sky island pavilion, Cloud-Top Palace |
| `chinese-temple-pavilion.glb` | `chinese-temple-pavilion` | Jade Sect hall (Spiritual Mountain) |
| `chinese-buddhist-temple.glb` | `chinese-buddhist-temple` | Spiritual Mountain lower temple |
| `chinese-palace-hall.glb` | `chinese-palace-hall` | Cloud-Top Palace, Divine Apex halls, Immortal ruin |
| `big-wild-goose-pagoda.glb` | `big-wild-goose-pagoda` | Central tower of the Cloud-Top Palace |
| `forbidden-city-gate.glb` | `forbidden-city-gate` | Great gate of the Divine Apex |
| `temple-of-heaven.glb` | `temple-of-heaven` | Sanctuary behind the Apex Altar |
| `iron-lantern.glb` | `iron-lantern` | Road lanterns in Mortal, Spiritual, Divine |
| `great-wall-section.glb` | `great-wall-section` | Ancient wall ruin on the eastern Mortal ridge |
| `terracotta-warrior-statue.glb` | `terracotta-warrior-statue` | Fallen guardians; drifting titan remains in the Immortal void |
| `cherry-blossom-tree.glb` | `cherry-blossom-tree` | Wutong grove of the Fenghuang |
| `pine-tree.glb` | `pine-tree` | Reserved for close-up mountain pines |
| `chinese-dragon.glb` | `chinese-dragon` | Yunhe Long, the celestial dragon of Spiritual Mountain |
| `peacock.glb` | `peacock` | Not used by the game any more (kept in `assets/models/` for reference; the Fenghuang is now procedural) |
| `red-crowned-crane.glb` | `red-crowned-crane` | Spirit crane flock of Spiritual Mountain |
| `koi-fish.glb` | `koi-fish` | Underworld spirit koi and astral koi |

More from **mint.gg** (CC0 1.0):

| File | Source slug | Used for |
| --- | --- | --- |
| `chinese-courtyard-house.glb` | `chinese-courtyard-house` | Mortal village courtyard compound (east bank) |
| `stone-pagoda-lantern.glb` | `stone-pagoda-lantern` | Stone pagoda lanterns at Starfall approach, Spiritual halls, Xuan causeway and Divine processional way |

From **3dassets.dev** (`https://cdn.3dassets.dev/assets/<id>/v1/model.glb`, CC0 1.0, flat-colour materials, no textures) — all used in the Jade Mirror Garden:

| File | Asset id | Used for |
| --- | --- | --- |
| `lotus-pond-pavilion.glb` | `lotus-pond-pavilion` (36223) | Lotus pond, water pavilion, arched bridge, paving, lotus clusters and floating lanterns |
| `palace-wall-moon-gate.glb` | `palace-wall-moon-gate` (36166) | Moon gate entrance wall with open moon leaf |
| `palace-wall-straight.glb` | `palace-wall-straight` (36161) | Two straight wall bays flanking the moon gate |
| `standing-garden-lantern.glb` | `standing-garden-lantern` (36187) | Four standing stone garden lanterns (lit) |
| `stone-incense-burner.glb` | `stone-incense-burner` (36190) | Incense burner on the court slab |
| `rockery-outcrop.glb` | `rockery-outcrop` (36180) | Rockery outcrop at the court edge |
| `scholars-stone.glb` | `scholars-stone` (36186) | Two scholar stones |
| `garden-stone-bench.glb` | `garden-stone-bench` (36196) | Stone garden bench |
| `plum-tree-in-blossom.glb` | `plum-tree-in-blossom` (36195) | Two blossoming plum trees |
| `bamboo-clump.glb` | `bamboo-clump` (36194) | Two bamboo clumps |

Note: these 3dassets.dev models store `POSITION` and `NORMAL` as normalised signed shorts with
`KHR_mesh_quantization`, which Godot 4.8 rejects on import. `godot/tools/dequant_glb.py` converts
those accessors to float32 and strips the extension before import.

From **Grab3D** (`https://grab3d.com/models/<path>`, CC0 1.0):

| File | Source path | Used for |
| --- | --- | --- |
| `wish-sky-lantern.glb` | `props/wish-sky-lantern` | Drifting sky lanterns in Mortal, Spiritual and Divine realms |
| `tea-house.glb` | `buildings/tea-house` | Mortal village tea house on the east bank |
| `hanging-lantern-cluster.glb` | `props/hanging-lantern-cluster` | Hanging lantern clusters at the mortal paifang and tea house, Spiritual pavilion, Registry Shrine and Divine gate |
| `stone-lantern.glb` | `props/stone-lantern` | Stone lanterns along the Mortal village road |
| `bamboo-grove-cluster.glb` | `nature/bamboo-grove-cluster` | Eight bamboo stands on the Spiritual Mountain flanks |
| `bridge.glb` | `buildings/bridge` | Starfall approach bridge over the rill east of the Mortal road (Z 360) |
| `bonsai-tree-pot.glb` | `nature/bonsai-tree-pot` | Two bonsai pots in the Jade Mirror Garden |
| `koi-fish-pond-small.glb` | `nature/koi-fish-pond-small` | Small koi basin beside the lotus pond |

Note: the models' embedded textures were downscaled (512 px base colour, 256 px normal, 128 px
ORM) by `godot/tools/shrink_glb.py` so the exported web build stays small. Mesh data is unchanged.
The two new Grab3D garden models also passed through `shrink_glb.py`.

## Procedural content (original, no external licence)

Everything below is generated in code at runtime or build time; no external assets are used.

- **Wutong Fenghuang** (`scripts/sky_life.gd`, built with `scripts/mesh_kit.gd`): a vermilion-and-gold
  firebird with a crested head, two nine-feather wing fans and six tail plumes with gold eyes.
  It replaces the earlier tinted peacock silhouette.
- **Stage vignettes and roadside life** (`scripts/realm_life.gd`): low-poly vertex-coloured figures
  (villagers, farmers, Shendaoist preacher and listeners, Jade Sect disciples, yao spirit-beasts,
  xiandao and modao adepts, lantern bearers, boatmen, scholars, celestial host and guards), props,
  banners and soul-flame beacons, ported from the original `src/game/realmLife.ts` and
  `src/game/livingWorld.ts` layouts.
- **Audio** (`scripts/audio_synth.gd`, `scripts/audio_director.gd`): all sound is synthesised as
  16-bit mono PCM at startup — five 4-second looping ambience beds (one per realm), footsteps,
  jump, land, dash, Spirit Pulse, relic chime, breakthrough swell, realm gong, updraft, Qi Glide
  wind loop and ascension hymn. No audio files are shipped and no audio licences apply.
- **Banner cloth shader** (`shaders/banner.gdshader`): vertex-wave cloth for stage banners.

## Fonts (SIL Open Font License 1.1)

- **Ma Shan Zheng** (Chinese brush script) — https://fonts.google.com/specimen/Ma+Shan+Zheng — licence in `assets/fonts/OFL-MaShanZheng.txt`
- **Cinzel** (Latin display serif) — https://fonts.google.com/specimen/Cinzel — licence in `assets/fonts/OFL-Cinzel.txt`

## Original project material

World layout, realm names, lore inscriptions, creature habitats, simulation rules and the
pilgrim design are ported from the original Soulstream TypeScript prototype in this repository
(`src/game/*.ts`).
