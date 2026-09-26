# Solaris-3 Field Atlas

A self-contained, schematic geography atlas for **Wuthering Waves**, with curated coverage of selected locations.

Open **index.html** directly in a modern browser. The atlas has no runtime dependencies, backend, and no build step. Its three webfonts load from Google Fonts when the browser is online; every type stack falls back to local faces, so the atlas stays fully usable offline.

For an HTTP preview, run `make` and open <http://localhost:8000>. This is optional; the app and its local-state features also work from `file://`.

## What is included

- 80 hierarchical records, including Solaris-3, broad territories, provinces/map layers, and 68 trackable location nodes
- Selected geography of Huanglong, The Black Shores, Rinascita, and the Roya Frostlands/Lahai-Roi, plus the Somnoire dream realm as a separate, non-physical frame
- Clickable SVG nodes with exact breadcrumbs and location-type labels
- Eleven sourced connections, with distinct land, sea, air, vertical, and special-access relationships
- Name, alias, character-association, and alternate-spelling search
- Territory, type, version-era, and detail-level filters
- Pan, zoom, keyboard-selectable nodes, and responsive layouts
- Spoiler-safe defaults with an intentional story-context gate
- Browser-local visited and want-to-explore tracking
- An in-app research register linking the sources used
- A Wuthering Waves in-game UI theme driven entirely by `wuwa-design-tokens/`

## Theme

The interface is styled from `wuwa-design-tokens/wuwa-design-tokens.css`, which `index.html` links **before** `styles.css`. Every colour, space, radius, shadow and type stack in the app resolves to a `--wuwa-*` custom property, so re-tuning the token file re-themes the atlas without touching component code.

Two token groups carry app-specific meaning:

- the four broad territories are keyed to **elemental** hues (Huanglong → aero, Black Shores → electro, Rinascita → fusion) plus **rarity-3** blue for the Roya Frostlands, which keeps them clear of the cyan selection state; the Somnoire takes **havoc** crimson so the dream realm never reads as one of them
- **brass gold** marks headings, pressed filters and primary actions; **cyan** marks selection, direct connections and focus

Territory colour is applied through a `data-territory-key` attribute resolved in CSS, so `atlas-data.js` carries no presentation values. Note that `data-territory` is a different thing: it is the territory _filter_ value on the rail buttons.

The token file names Rajdhani, Inter and JetBrains Mono. `index.html` requests those three faces from Google Fonts, which is the atlas's only network request; if the request fails or the browser is offline, each stack falls back to a locally installed face and then to system equivalents. Nothing else in the app depends on the network.

The layout is intentionally **not to scale** and does not encode compass bearings. Breadcrumbs communicate parentage; connector lines show selected documented geographic or access relationships. Temporary event maps, most instances, and unverified routes are omitted.

Two places are deliberately not ordinary ground. The **Somnoire** is a dream realm reached through doors, so it is drawn in its own frame off to the side rather than inside any territory; its only encoded link is the door that opened at Startorch Academy. The **Xuanyuan Domain** is the control mainframe of Xuanfang Hold — an information space, filed under the Hold rather than beside the Land of Xuanfang's surface areas.

## Validation

Run the direct Playwright browser suite:

```sh
npm ci
npx playwright install chromium
npm test
```

Development dependencies are only needed for automated tests. The atlas itself still opens directly from disk and works offline, on fallback faces. The tests exercise selection, search, combined filters, spoiler controls, saved state, mobile interaction, SVG pan/zoom, and structural data checks. See [VALIDATION.md](VALIDATION.md) for findings and factual limits, and [PLAYWRIGHT-README.md](PLAYWRIGHT-README.md) for interactive browser automation.

The geographic dataset lives in **atlas-data.js**, separate from routes, rendering, and all presentation values, so names and parentage can be corrected without touching the interface.

## Site files

`404.html`, `site.webmanifest`, the icons, and `og.png` use the atlas branding. `solaris3-map-icon.png` is the original icon; `solaris3-map-icon-rounded.png` preserves its artwork with transparent rounded corners and supplies the favicon, touch, and manifest sizes. `og.svg` is the editable share-card source. The root also includes `.nojekyll` and `robots.txt` for static hosting. The atlas is published with GitHub Pages at <https://memiux.github.io/solaris3-map/>; the canonical, `og:url`, and `og:image` URLs in `index.html` and the `/solaris3-map/` return path in `404.html` assume that address, so update them together if it moves.

The code is MIT-licensed; see [LICENSE](LICENSE). Wuthering Waves names and world content remain the property of their respective owners.
