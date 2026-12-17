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
| `peacock.glb` | `peacock` | Wutong Fenghuang (tinted vermilion/gold silhouette — interim model; see note below) |
| `red-crowned-crane.glb` | `red-crowned-crane` | Spirit crane flock of Spiritual Mountain |
| `koi-fish.glb` | `koi-fish` | Underworld spirit koi and astral koi |

From **Grab3D** (`https://grab3d.com/models/props/wish-sky-lantern`, CC0 1.0):

| File | Used for |
| --- | --- |
| `wish-sky-lantern.glb` | Drifting sky lanterns in Mortal, Spiritual and Divine realms |

Note: the models' embedded textures were downscaled (512 px base colour, 256 px normal, 128 px
ORM) by `godot/tools/shrink_glb.py` so the exported web build stays small. Mesh data is unchanged.

## Fonts (SIL Open Font License 1.1)

- **Ma Shan Zheng** (Chinese brush script) — https://fonts.google.com/specimen/Ma+Shan+Zheng — licence in `assets/fonts/OFL-MaShanZheng.txt`
- **Cinzel** (Latin display serif) — https://fonts.google.com/specimen/Cinzel — licence in `assets/fonts/OFL-Cinzel.txt`

## Original project material

World layout, realm names, lore inscriptions, creature habitats, simulation rules and the
pilgrim design are ported from the original Soulstream TypeScript prototype in this repository
(`src/game/*.ts`).
