# Agent Instructions

## Project identity

This repository is a Xianxia pilgrimage game. It is not a conventional combat RPG. The player is an anonymous pilgrim traveling through an ancient cultivation world. Exploration, traversal, atmosphere, discovery and observing a living universe are the central experience.

Before planning or changing world content, read these documents in full:

1. docs/GAME_VISION.md
2. docs/WORLD_BIBLE.md
3. docs/WORLD_CONTENT.md
4. docs/DEVELOPMENT_ROADMAP.md

These documents are the creative direction and shared design context for the project. Source code describes the current implementation; it does not define the limits of the intended world.

## Non-negotiable design constraints

- Do not treat the five current realms as the complete content list. They are broad macro-regions that can contain many subregions, settlements, landmarks, ecosystems and optional discoveries.
- Do not turn the game into a combat-focused RPG. Combat, duels, tribulations, sect conflicts and battles between creatures belong to the world simulation and should generally be observed by the pilgrim.
- Preserve the anonymous pilgrim and the Journey-like emphasis on scale, movement, quiet discovery and environmental storytelling. Take inspiration from its emotional and design principles; do not copy its content or presentation wholesale.
- The world must feel ancient, populated, mythic and alive independently of the player.
- Ancient mortal civilizations, mysterious ruins, living mythical creatures (especially Chinese celestial dragons and Fenghuang/phoenix-like beings), spiritual beasts and autonomous world events are core design opportunities, not optional decorative extras.
- Do not add isolated scenery without explaining how it fits the geography, ecology, history and visual language of its region.
- Do not assume every discovery needs a quest, combat encounter, collectible or explicit explanation.
- Do not invent definitive historical connections or cosmological rules when the world bible marks them as unresolved. Propose alternatives and explain consequences.
- Do not confuse an object being present in code with a complete gameplay or simulation system. State whether content is static scenery, animated scenery, autonomous behavior, interactive content or only lore text.

## Required workflow for world-design tasks

1. Inspect the current implementation and relevant documentation before proposing changes. Search the full repository, not only the five realm definitions.
2. Read the relevant sections of the world bible and current-content inventory.
3. Separate findings into:
   - already implemented and verified,
   - partially implemented,
   - mentioned only in comments or lore,
   - proposed but not implemented,
   - unresolved design decisions.
4. Explain how a proposal connects to existing geography, neighboring locations, history, inhabitants, creatures and traversal.
5. For broad or architectural changes, present a coherent plan first. Do not silently decide unresolved world-scale questions.
6. Break approved work into small, independently verifiable implementation steps with explicit acceptance criteria.
7. Do not begin implementation when the user asked only for research, an audit or a design proposal.

## Implementation requirements

- Preserve existing systems unless a replacement is explicitly approved and its migration is planned.
- Prefer data-driven, modular content definitions over adding another large block of hard-coded placements to a monolithic builder.
- Consider distant silhouettes and landmarks, foreground exploration, optional routes, verticality and the relationship between visible scenery and reachable locations.
- For creatures, design their habitat, scale, locomotion, behavior, rarity, migration and interactions with the environment. A static mesh alone does not satisfy a request for living wildlife.
- For world events, consider their lifecycle, triggers, update cost, visibility distance, persistence and what remains after the event.
- Use deterministic placement where appropriate and avoid expensive per-frame work or unnecessary allocations.
- Keep the game usable on modest hardware. Reuse geometry/materials, instance repeated scenery, use level-of-detail or distance-based activation where appropriate, and avoid loading or animating every distant entity at full fidelity.
- Keep visual direction coherent with Xianxia motifs and the region's identity. Do not use generic fantasy props as substitutes for researched, contextually appropriate design.
- Update the design documents when an approved change materially alters canon, geography, creature behavior or the roadmap.

## Verification and reporting

- Run the relevant tests and build/type checks after code changes.
- Add or update tests for data invariants and deterministic systems where appropriate.
- Do not claim a feature is complete because a model or placeholder appears in the scene.
- Report exactly what was implemented, what remains static or simulated, which tests were run, and any known limitations.
- Do not close an issue or mark a task complete unless its acceptance criteria are satisfied.

## Documentation discipline

When documentation and implementation differ, describe the difference explicitly. Do not rewrite the design vision merely to make it match current limitations. Conversely, do not describe proposed content as already implemented.

The user has final creative authority. When a choice is unresolved, surface the options and trade-offs rather than making an irreversible assumption.
