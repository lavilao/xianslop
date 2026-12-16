# Soulstream — Godot 4 Remake

A contemplative pilgrimage across a vast Xianxia valley: crimson maples and glowing
lantern stones line a river that runs from a plateau waterfall down to the lake where
you wake. A jade dragon circles the rim of the valley for eternity, a phoenix wheels
around a floating island, wisps drift along the soulstream, and a colossal runic ring
gate waits in the river gorge — sealed until all five shrines have heard your song.

Art direction: monumental Xianxia landscapes, atmospheric depth, ancient
Chinese-inspired architecture, mysterious ruins, mythical wildlife, celestial
creatures, and a sense of pilgrimage. Environmental composition, distant landmarks,
natural beauty and moments of wonder come first; there are no enemies, no combat,
and almost no UI.

Built with **Godot 4.3 (Forward+)**. Everything is procedural — shaders and GDScript
only, zero binary assets — so the repository is the game.

## Run it

1. Install [Godot 4.3+](https://godotengine.org/download) (standard build, not .NET).
2. Open the `godot/` folder in Godot (this folder — `project.godot` inside), let it
   import, press **F5**.

First run generates the world in a few seconds ("forging the valley...").

## Controls

| Input | Action |
| --- | --- |
| `W A S D` / left stick | Move |
| Mouse / right stick | Look |
| `SPACE` / A | Jump — **hold in mid-air to glide** |
| `SHIFT` / RB | Sprint |
| `E` / X | Resonate (sing) — awaken shrines, stir the ruins, surge the soulstream |
| Mouse wheel | Camera zoom |
| `F3` | Toggle cinematic lighting (SDFGI + MSAA) |
| `ESC` | Release / capture mouse |

## The pilgrimage

1. Follow the glowing soulstream north from the lakeshore.
2. Find and resonate with **5 shrines** (the stream, the light pillars, and the
   wisps all point the way).
3. Lighting all five unseals the great ring gate in the gorge.
4. Walk through it. Something remembers you.

## Art direction → features (from the reference painting)

- Straw-hat pilgrim on the cliff → the player character, gliding with a
  feather-light descent.
- Red maple + glowing stone lanterns → 750 swaying maples, riverside lantern stones.
- Sea of clouds, layered mountains, waterfalls → custom sky shader, height fog +
  volumetric fog light shafts, plateau waterfall with mist.
- Palace complex above the clouds → five-tier pagoda courtyard on the northern
  plateau, gold-lit eaves, a beacon pillar visible from the start.
- Silver dragon + phoenix → serpentine dragon on an eternal valley loop, phoenix
  circling a floating island; both trail embers.
- Floating islands → three drifting islands with falling water.
- Giant runic ring gate → the sealed gate in the river gorge; runes ignite when the
  shrines are lit.

## Godot-specific tricks used

- **Custom sky shader** (`shaders/sky.gdshader`): dusk gradient, sun halo, FBM cloud
  band, faint stars — also drives ambient light and reflections for the whole scene.
- **Volumetric fog + SDFGI** for real light shafts and emissive-boosted GI
  (`F3` toggles the heavy part).
- **Analytic terrain**: the heightfield is a pure function `height_at(x, z)`
  (ridged mountains + river carve + trail + lake + plateau), so terrain, water,
  scatter, landmarks, creatures and the soulstream curve all agree without
  raycasts. 40k vertices, trimesh collision, built at startup.
- **MultiMesh** scattering: maples (merged trunk+foliage mesh with per-instance hue
  via `INSTANCE_CUSTOM`), 4.5k grass tufts with wind sway in the vertex shader,
  rocks, glowshrooms.
- **GPUParticles3D** everywhere: wisps along the soulstream curve, waterfall mist,
  fireflies, dragon/phoenix ember trails, the lantern release over the lake,
  footstep dust.
- **Runtime-synthesized audio** (`scripts/audio_synth.gd`): a pentatonic drone pad,
  filtered-noise wind, resonance hum, shrine chimes and the gate rumble are mixed
  into an `AudioStreamGenerator` every frame — the project ships with no audio files.
- **Everything is code-built** (`scenes/main.tscn` is a single node with
  `scripts/main.gd`), which makes the whole game diffable in git.

## Project map

```
project.godot            config, autoloads
scenes/main.tscn         entry scene (root + script only)
scripts/
  main.gd                orchestrator: environment, build order, intro cinematic, ending
  game_state.gd          progression + runtime input registration
  terrain.gd             analytic valley + mesh + collision
  water.gd               river/lake/plateau-stream ribbons + waterfall + mist
  spirit_stream.gd       the guiding ribbon, curve, lights, wisps
  landmarks.gd           ring gate, palace, torii, ruins + rune circle, lanterns, floating islands
  scatter.gd             maples / rocks / grass / glowshrooms (MultiMesh)
  creatures.gd           dragon + phoenix
  shrines.gd             five resonant shrines + lantern release
  player.gd              pilgrim: movement, glide, camera, sing
  hud.gd                 vignette/grain overlay, title, whispers, prompts
  audio_synth.gd         procedural ambient score
shaders/                 sky, terrain, foliage, water, waterfall, runes, dragon,
                         ribbon, beam, barrier, overlay
```

## Optional third-party assets

The game is deliberately asset-free so it runs from a bare clone. If you want to
push the visuals further, drop-in CC0 packs work well:

- **Kenney Nature Kit** (CC0) — replace the low-poly rocks/trees; swap the meshes in
  `scripts/scatter.gd`.
- **Quaternius Ultimate Animated Animals / Dragons** (CC0) — replace the procedural
  dragon in `scripts/creatures.gd` with a skinned model.
- **KayKit - Adventure / Dungeon packs** (CC0) — swap the primitive-built pagoda and
  torii for kit-bashed architecture in `scripts/landmarks.gd`.
- **Poly Haven HDRIs** (CC0) — swap `shaders/sky.gdshader` for a panoramic sky.

No attribution required for the procedural code; check each pack's license before
redistributing.

## Performance notes

Designed for a discrete GPU at 1600×900+; an integrated GPU should still hold up
with `F3` (cinematic lighting off). Main levers if needed: `GRID` in
`scripts/terrain.gd`, instance counts in `scripts/scatter.gd`, and
`volumetric_fog_enabled` in `scripts/main.gd`.
