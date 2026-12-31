# Solaris-3 Field Atlas

A self-contained, schematic geography atlas for **Wuthering Waves**, with curated coverage through **Version 4.0** (December 22, 2026).

Open **index.html** directly in a modern browser. The atlas has no runtime dependencies, backend, and no build step. Its three webfonts load from Google Fonts when the browser is online; every type stack falls back to local faces, so the atlas stays fully usable offline.

For an HTTP preview, run `make` and open <http://localhost:8000>. This is optional; the app and its local-state features also work from `file://`.

## What is included

- 110 hierarchical records, including Solaris-3, broad territories, provinces/map layers, and 96 trackable location nodes
- Selected geography of Huanglong, The Black Shores, Rinascita, the Roya Frostlands/Lahai-Roi, and the New Federation, plus the Somnoire dream realm as a separate, non-physical frame
- Clickable SVG nodes with exact breadcrumbs and location-type labels
- Thirteen sourced connections, with distinct land, sea, air, vertical, and special-access relationships
- Name, alias, character-association, and alternate-spelling search
- Territory, type, map release (1.x through 4.x), and detail-level filters
- Pan, zoom, keyboard-selectable nodes, and responsive layouts
- Spoiler-safe defaults with an intentional story-context gate
- Browser-local visited and want-to-explore tracking
- An in-app research register linking the sources used
- A Wuthering Waves in-game UI theme driven entirely by `wuwa-design-tokens/`

## Theme

The interface is styled from `wuwa-design-tokens/wuwa-design-tokens.css`, which `index.html` links **before** `styles.css`. Every colour, space, radius, shadow and type stack in the app resolves to a `--wuwa-*` custom property, so re-tuning the token file re-themes the atlas without touching component code.

Two token groups carry app-specific meaning:

- the five territories use **aero** for Huanglong, **electro** for the Black Shores, **fusion** for Rinascita, **rarity-3** blue for the Roya Frostlands, and **spectro** for the New Federation. The Somnoire uses **havoc** crimson to distinguish the dream realm
- **brass gold** marks headings, pressed filters and primary actions; **cyan** marks selection, direct connections and focus

Territory colour is applied through a `data-territory-key` attribute resolved in CSS, so `atlas-data.js` carries no presentation values. Note that `data-territory` is a different thing: it is the territory _filter_ value on the rail buttons.

The token file names Rajdhani, Inter and JetBrains Mono. `index.html` requests those three faces from Google Fonts, which is the atlas's only network request; if the request fails or the browser is offline, each stack falls back to a locally installed face and then to system equivalents. Nothing else in the app depends on the network.

The layout is intentionally **not to scale** and does not encode compass bearings. Breadcrumbs communicate parentage; connector lines show selected documented geographic or access relationships. Temporary event maps, most instances, and unverified routes are omitted.

The **Somnoire** has its own frame for Night City and the Train of Souls. The door at Startorch Academy leads specifically to Night City. In Huanglong, the **Xuanyuan Domain** and **Simulacrum Nexus of Mengzhou** both sit under Xuanfang Hold. The Nexus has a special access link through the Manifold Sanctum.

To explore **Version 4.0**, select **New Federation** in the territory filters. Core map shows Sierra Buffalo’s seven exploration regions. Explorer adds seven places within them, including Buffalo Rock and the underwater approach to Old Eden. The release filters work independently of territory, so 3.x also includes the new spaces in Huanglong and the Somnoire.

## Geographic sources and limits

A missing line means the atlas has no recorded connection. Locations may still be connected in the game. For example, the atlas groups Night City's three areas without showing routes between them. Structural tests check references and layout. They cannot verify geographic claims.

**Spoiler warning.** Community pages and quest transcripts may reveal story details. Some wiki pages were unavailable during research, so the atlas relies on indexed excerpts for part of the evidence.

- [Version 4.0](https://wutheringwaves.kurogames.com/en/main/news/detail/5930) lists the seven regions of [Sierra Buffalo](https://wutheringwaves.wiki.gg/wiki/Sierra_Buffalo). The [Sunken Deep area list](https://wutheringwaves.wiki.gg/wiki/Sunken_Deep) and [quest transcript](https://wutheringwaves.wiki.gg/wiki/Rustbone%27s_Plaint) document the underwater approach to Old Eden via Archspring Waterpath. Individual region entries in the app’s source register cover the other settlements and landmarks.
- [Version 3.8](https://wutheringwaves.kurogames.com/en/main/news/detail/5783) introduces the [Train of Souls](https://wutheringwaves.wiki.gg/wiki/Train_of_Souls). Its four named interiors are grouped under the train in the Somnoire.
- [Version 3.7](https://wutheringwaves.kurogames.com/m/en/main/news/detail/5476) names the seven main areas of the [Simulacrum Nexus](https://wutheringwaves.wiki.gg/wiki/Simulacrum_Nexus_of_Mengzhou). [Kuro’s patch notes](https://wutheringwaves.kurogames.com/en/main/news/detail/5571) describe the Sanctum entrance. [Mengxuan Vale](https://wutheringwaves.wiki.gg/wiki/Mengxuan_Vale) sits within the Heart of Stillness.
- [Version 3.0](https://steamcommunity.com/games/3513350/announcements/detail/518607443608993813) lists the Lahai-Roi launch regions. [Version 3.5](https://steamcommunity.com/games/3513350/announcements/detail/671746950739003837) names the Land of Xuanfang and its four areas. The [Xuanfang](https://wutheringwaves.fandom.com/wiki/Xuanfang) and [Jinzhou Province](<https://wutheringwaves.fandom.com/wiki/Jinzhou_(Province)>) entries document provincial geography and the Gorges of Spirits passage.
- [Version 3.6](https://steamcommunity.com/games/3513350/announcements/detail/681884487904133209) lists Xuanyuan Domain and its quest requirement. Its placement under Xuanfang Hold comes from [transcribed quest dialogue](https://wutheringwaves.fandom.com/wiki/Song_of_the_Heart_Sword). The atlas shows no physical route to the Domain.
- [Version 3.4](https://steamcommunity.com/games/3513350/announcements/detail/712276809750675952) identifies Somnoire: Night City as a collaboration area. The [Somnoire](https://wutheringwaves.fandom.com/wiki/Somnoire) and [Night City](https://wutheringwaves.fandom.com/wiki/Somnoire:_Night_City) entries document the hierarchy, and [At Dream's Edge](https://wutheringwaves.fandom.com/wiki/At_Dream%27s_Edge) places the door at Startorch Academy.
- Kuro's articles cover the [Porto-Veno, Beohr Waters and Avinoleum connection](https://blog.playstation.com/2025/03/21/wuthering-waves-version-2-2-launches-march-26-tangled-truth-in-inverted-tower/) and [Sonoro access to Chronorift Metropolis](https://blog.playstation.com/?p=412034).
- Transcribed game descriptions document the [Stargate descent](https://wutheringwaves.fandom.com/wiki/Black_Shores_Archipelago), [Vault elevator](https://wutheringwaves.fandom.com/wiki/Vault_Underground), [Starward Riseway](https://wutheringwaves.fandom.com/wiki/Lahai-Roi) and [Sanguis canyon crossing](https://wutheringwaves.fandom.com/wiki/By_Sun%27s_Burning_Hand#Glossary).

## Validation

Run the direct Playwright browser suite:

```sh
npm ci
npx playwright install chromium
npm test
```

Development dependencies are only needed for automated tests. The atlas itself still opens directly from disk and works offline, on fallback faces. The tests exercise selection, search, combined filters, spoiler controls, saved state, mobile interaction, SVG pan/zoom, and structural data checks. See [PLAYWRIGHT-README.md](PLAYWRIGHT-README.md) for interactive browser automation.

The geographic dataset lives in **atlas-data.js**, separate from routes, rendering, and all presentation values, so names and parentage can be corrected without touching the interface.

## Site files

`404.html`, `site.webmanifest`, the icons, and `og.png` use the atlas branding. `solaris3-map-icon.png` is the original icon; `solaris3-map-icon-rounded.png` preserves its artwork with transparent rounded corners and supplies the favicon, touch, and manifest sizes. `og.svg` is the editable share-card source. The root also includes `.nojekyll` and `robots.txt` for static hosting. The atlas is published with GitHub Pages at <https://memiux.github.io/solaris3-map/>; the canonical, `og:url`, and `og:image` URLs in `index.html` and the `/solaris3-map/` return path in `404.html` assume that address, so update them together if it moves.

The code is MIT-licensed; see [LICENSE](LICENSE). Wuthering Waves names and world content remain the property of their respective owners.
