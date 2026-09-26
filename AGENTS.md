# Solaris-3 Atlas: Agent Guidance

## Project goal

Build a small local, semi-interactive schematic geography atlas for **Wuthering Waves**. It should help a returning player understand how locations fit together on **Solaris-3**—hierarchy, relative placement, adjacency, and exploration context—not recreate the in-game map's terrain or geometry.

## Current repository state

- The atlas is implemented and working: `index.html`, `styles.css`, `app.js` (rendering and interaction), `atlas-data.js` (geographic records), and a Chromium Playwright suite in `tests/atlas.spec.js`. `README.md` describes the app, `VALIDATION.md` records findings, corrections, and factual limits.
- The theme is driven by `wuwa-design-tokens/`, linked before `styles.css`; keep presentation values out of `atlas-data.js`.
- Preserve unrelated uncommitted user files and changes.
- Stay with HTML, CSS, vanilla JavaScript, and SVG, loaded straight from disk with no build step. Do not introduce a framework without a compelling, stated reason.

## Product priorities

Prioritize, in order:

1. Geographic clarity
2. Hierarchy clarity
3. Connections and adjacency
4. Exploration usefulness
5. Easy navigation
6. Story context as an optional, secondary layer

Simple schematic shapes, nodes, and connectors are desired. Do not spend effort on cartographic accuracy, topographic styling, or a visual recreation of the game map.

## Data and research requirements

- Treat **Solaris-3** as the top-level container.
- Do not infer game geography or terminology from memory. Before encoding or correcting geographic data, research and cross-check the relevant state of the game.
- Prefer sources in this order: official Wuthering Waves material, accessible in-game data, high-quality community databases/wikis, then other reliable references.
- Verify official spelling/transliteration, geographic parentage, region/subregion distinctions, important settlements and exploration areas, physical/special-travel relationships, and versions introduced when shown.
- Keep geographic data separate from rendering/UI code so factual corrections are easy.
- Model hierarchy separately from graph connections. Useful location fields include `id`, `name`, `type`, `parentId`, `regionId`, `description`, `connections`, layout coordinates, `introducedVersion`, optional story metadata, and aliases.
- Do not classify quest or story-title names as locations without verification.

## UX requirements

- A selected location must clearly show its breadcrumb, e.g. `Solaris-3 → major region → subregion → location`, and whether it is a region, city, settlement, landmark, etc.
- Favor SVG: it supports semantic nodes, connectors, crisp scaling, hover/click states, and pan/zoom.
- Useful first-class interactions: click details, direct-connection highlighting, concise hover information, search/focus (including aliases), and pan/zoom.
- Keep filtering useful but restrained: type and region filters are good initial candidates. Version filtering and localStorage-backed visited/want-to-explore state are valuable follow-ups when they do not clutter the initial view.

## Spoilers and player context

- Default to spoiler-safe geography. The player skipped some cutscenes while catching up on the main story.
- Use story-detail levels: `0` pure geography, `1` non-spoiler context, `2` mild story context, `3` significant spoilers. Default UI exposes only levels 0–1; higher levels require an intentional toggle/warning.
- A version/timeline view is especially useful for showing locations added while the player was away.
- Character associations (Chisa, Phrolova, Lynae, Yangyang, Carlotta) are optional metadata and must not displace geographic clarity.

## Validation

- When implementation begins, verify core interaction paths in a browser (including selection, search, filtering, spoiler controls, and saved local state if added).
- Keep the atlas usable locally with no backend requirement.
