"use strict";

/* ================================================================
   UI + RENDERING
   ================================================================ */

const STORAGE_KEY = "solaris3-atlas-state-v1";
const ERA_KEYS = ["legacy", "2x", "3x", "4x"];
// View limits follow the world box in atlas-data.js, so the layout can grow
// there without re-tuning the renderer.
const HOME_VIEW = { x: 0, y: 0, w: WORLD.w, h: WORLD.h };
const VIEW_MAX_W = WORLD.w * 1.12;
const VIEW_MAX_H = WORLD.h * 1.14;
const VIEW_MIN_W = 260;
// Screen pixels a press may travel on empty map and still count as a click
// (clear the selection) rather than a pan.
const CLICK_TOLERANCE = 5;
const svg = document.getElementById("atlasMap");
svg.setAttribute("viewBox", [HOME_VIEW.x, HOME_VIEW.y, HOME_VIEW.w, HOME_VIEW.h].join(" "));
svg.querySelectorAll("#viewport > rect").forEach(function (frame) {
	frame.setAttribute("width", WORLD.w - 2 * frame.x.baseVal.value);
	frame.setAttribute("height", WORLD.h - 2 * frame.y.baseVal.value);
});
const stage = document.getElementById("mapStage");
const clusterLayer = document.getElementById("clusterLayer");
const routeLayer = document.getElementById("routeLayer");
const nodeLayer = document.getElementById("nodeLayer");
const tooltip = document.getElementById("mapTooltip");
const detailPanel = document.getElementById("detailPanel");
const detailContent = document.getElementById("detailContent");
const searchInput = document.getElementById("searchInput");
const searchResults = document.getElementById("searchResults");
const searchClear = document.getElementById("searchClear");
// Keep the results outside the scrolling controls so neither rail clips them.
document.body.appendChild(searchResults);
searchInput.setAttribute("aria-controls", "searchResults");
searchInput.setAttribute("aria-expanded", "false");

let savedState = loadState();
let state = {
	selectedId: "solaris3",
	hoveredId: null,
	territory: "all",
	eras: new Set(ERA_KEYS),
	view: "explorer",
	storyLevel: savedState.storyLevel ?? 1,
	types: new Set(["region", "settlement", "area", "special"]),
	visited: new Set(savedState.visited || []),
	wishlist: new Set(savedState.wishlist || []),
};

let viewBox = Object.assign({}, HOME_VIEW);
let pointerDrag = null;
let searchCursor = -1;
let viewAnimation = null;
let detailReturnFocus = null;

function loadState() {
	try {
		const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
		if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
		const validIds = function (value) {
			return Array.isArray(value)
				? value.filter(function (id) {
						return typeof id === "string" && isTrackable(LOCATION_BY_ID.get(id));
					})
				: [];
		};
		const visited = validIds(saved.visited);
		return {
			visited: visited,
			wishlist: validIds(saved.wishlist).filter(function (id) {
				return !visited.includes(id);
			}),
			storyLevel: [0, 1, 2, 3].includes(saved.storyLevel) ? saved.storyLevel : 1,
		};
	} catch (error) {
		return {};
	}
}

function saveState() {
	try {
		localStorage.setItem(
			STORAGE_KEY,
			JSON.stringify({
				visited: Array.from(state.visited),
				wishlist: Array.from(state.wishlist),
				storyLevel: state.storyLevel,
			})
		);
		document.getElementById("saveStatus").textContent = "saved locally";
	} catch (error) {
		document.getElementById("saveStatus").textContent = "this session only";
	}
}

function escapeHtml(value) {
	return String(value)
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&#039;");
}

/* Geometry helpers for the chamfered "cut corner" plates and HUD brackets
   that carry the Wuthering Waves panel language into SVG. */
function chamferedPlate(x, y, w, h, cut) {
	return (
		"M " +
		(x + cut) +
		" " +
		y +
		" H " +
		(x + w) +
		" V " +
		(y + h - cut) +
		" L " +
		(x + w - cut) +
		" " +
		(y + h) +
		" H " +
		x +
		" V " +
		(y + cut) +
		" Z"
	);
}

// Territory bracket hugging a plate's cut corner, then running down its edge.
function plateAccent(x, y, w, h, cut, thickness, stub) {
	const inset = thickness * Math.SQRT2 - thickness;
	return (
		"M " +
		x +
		" " +
		(y + h) +
		" V " +
		(y + cut) +
		" L " +
		(x + cut) +
		" " +
		y +
		" H " +
		(x + cut + stub) +
		" V " +
		(y + thickness) +
		" H " +
		(x + cut + inset) +
		" L " +
		(x + thickness) +
		" " +
		(y + cut + inset) +
		" V " +
		(y + h) +
		" Z"
	);
}

function cornerBrackets(x, y, w, h, arm) {
	return [
		"M " + x + " " + (y + arm) + " V " + y + " H " + (x + arm),
		"M " + (x + w - arm) + " " + y + " H " + (x + w) + " V " + (y + arm),
		"M " + (x + w) + " " + (y + h - arm) + " V " + (y + h) + " H " + (x + w - arm),
		"M " + (x + arm) + " " + (y + h) + " H " + x + " V " + (y + h - arm),
	].join(" ");
}

function svgElement(name, attributes) {
	const element = document.createElementNS("http://www.w3.org/2000/svg", name);
	Object.keys(attributes || {}).forEach(function (key) {
		element.setAttribute(key, attributes[key]);
	});
	return element;
}

// Territory display names come from the cluster frames, so the data file does
// not have to carry presentation strings.
const TERRITORY_LABELS = CLUSTERS.reduce(function (labels, cluster) {
	labels[cluster.id] = cluster.title;
	return labels;
}, {});

function getAncestors(location) {
	const chain = [];
	let current = location;
	const guard = new Set();
	while (current && !guard.has(current.id)) {
		chain.unshift(current);
		guard.add(current.id);
		current = current.parentId ? LOCATION_BY_ID.get(current.parentId) : null;
	}
	return chain;
}

function typeGroups(location) {
	if (location.type === "city-region") return ["region", "settlement"];
	if (location.type === "region") return ["region"];
	if (location.type === "city" || location.type === "settlement") return ["settlement"];
	if (location.type === "special") return ["special"];
	return ["area"];
}

function typeGroup(location) {
	const groups = typeGroups(location);
	return Array.isArray(groups) ? groups[0] : groups;
}

function eraOf(version) {
	const major = parseInt(String(version).split(".")[0], 10);
	if (major === 1) return "legacy";
	if (major === 2) return "2x";
	if (major === 3) return "3x";
	if (major === 4) return "4x";
	return null;
}

function versionMatches(version) {
	const era = eraOf(version);
	// Anything outside the release chips (containers, future versions) always shows.
	return era === null || state.eras.has(era);
}

function locationVisible(location) {
	if (location.render !== "node") return false;
	if (state.territory !== "all" && location.territory !== state.territory) return false;
	const groups = typeGroups(location);
	const normalizedGroups = Array.isArray(groups) ? groups : [groups];
	if (
		!normalizedGroups.some(function (group) {
			return state.types.has(group);
		})
	)
		return false;
	if (!versionMatches(location.introducedVersion)) return false;
	if (state.view === "core" && location.lod > 1) return false;
	return true;
}

function splitLabel(name) {
	if (name.length <= 19) return [name];
	const words = name.split(" ");
	let first = "";
	let second = "";
	words.forEach(function (word) {
		if ((first + " " + word).trim().length <= Math.ceil(name.length / 2) + 2 && !second) {
			first = (first + " " + word).trim();
		} else {
			second = (second + " " + word).trim();
		}
	});
	return second ? [first, second] : [name];
}

// Map plates carry an abbreviated type caption. TYPE_LABELS stays the canonical
// wording for the detail panel, search, and accessible names; types absent here
// already fit on a plate and fall back to the full label.
const PLATE_TYPE_LABELS = {
	nation: "Nation",
	province: "Province",
	macroregion: "Broad territory",
	"major-area": "Major area",
	region: "Map region",
	"city-region": "City region",
	territory: "Territory",
	special: "Special access",
};
// Advance per character of .node-type: 6.4px monospace plus 0.14em tracking.
const PLATE_TYPE_CHAR_W = 4.73;

function plateTypeLabel(location) {
	return (
		PLATE_TYPE_LABELS[location.type] ||
		TYPE_LABELS[location.type] ||
		location.type
	).toUpperCase();
}

function nodeDimensions(location) {
	const longest = Math.max.apply(
		null,
		splitLabel(location.name).map(function (line) {
			return line.length;
		})
	);
	const minWidth = location.type === "city-region" || location.type === "special" ? 104 : 88;
	// Floor the plate at the caption's own width so a short name can never let
	// the type caption bleed past the chamfered edge.
	const captionWidth = plateTypeLabel(location).length * PLATE_TYPE_CHAR_W + 18;
	return {
		w: Math.max(minWidth, captionWidth, Math.min(160, longest * 6.35 + 28)),
		h: splitLabel(location.name).length > 1 ? 49 : 43,
	};
}

function renderClusters() {
	clusterLayer.replaceChildren();
	CLUSTERS.forEach(function (cluster) {
		if (state.territory !== "all" && state.territory !== cluster.id) return;
		const group = svgElement("g", { "data-territory-key": cluster.id });
		const shell = svgElement("path", {
			class: "cluster-shell",
			d: chamferedPlate(cluster.x, cluster.y, cluster.w, cluster.h, 26),
		});
		const brackets = svgElement("path", {
			class: "cluster-bracket",
			d: cornerBrackets(cluster.x, cluster.y, cluster.w, cluster.h, 30),
		});
		const watermark = svgElement("text", {
			class: "cluster-watermark",
			x: cluster.x + cluster.w - 30,
			y: cluster.y + cluster.h - 26,
			"text-anchor": "end",
		});
		watermark.textContent = cluster.index;
		group.append(shell, brackets, watermark);

		const title = svgElement("g", {
			class: "cluster-title",
			transform: "translate(" + (cluster.x + 24) + " " + (cluster.y + 10) + ")",
			tabindex: "0",
			role: "button",
			"aria-label": "Select " + cluster.title,
		});
		title.appendChild(svgElement("path", { class: "plate", d: chamferedPlate(0, 0, 330, 57, 12) }));
		title.appendChild(
			svgElement("path", { class: "plate-edge", d: "M 0 12 L 12 0 L 16 0 L 4 12 L 4 57 L 0 57 Z" })
		);
		const index = svgElement("text", { class: "cluster-index", x: 21, y: 19 });
		index.textContent = cluster.index;
		const name = svgElement("text", { class: "cluster-name", x: 20, y: 43 });
		name.textContent = cluster.title;
		const meta = svgElement("text", { class: "cluster-meta", x: 314, y: 19, "text-anchor": "end" });
		meta.textContent = cluster.meta;
		title.append(index, name, meta);
		title.addEventListener("click", function () {
			selectLocation(cluster.id, true);
		});
		title.addEventListener("keydown", function (event) {
			if (event.key === "Enter" || event.key === " ") {
				event.preventDefault();
				selectLocation(cluster.id, true);
			}
		});
		group.appendChild(title);
		clusterLayer.appendChild(group);
	});

	SUBCLUSTERS.forEach(function (subcluster) {
		const parent = LOCATION_BY_ID.get(subcluster.id);
		const territory = parent
			? parent.territory
			: subcluster.id.startsWith("rinascita")
				? "rinascita"
				: null;
		if (state.territory !== "all" && territory && state.territory !== territory) return;
		const group = svgElement("g", { class: "subcluster" });
		group.appendChild(
			svgElement("path", {
				class: "subcluster-shell",
				d:
					subcluster.path ||
					chamferedPlate(subcluster.x, subcluster.y, subcluster.w, subcluster.h, 11),
			})
		);
		const label = svgElement("text", { x: subcluster.x + 32, y: subcluster.y + 4 });
		label.textContent = subcluster.label;
		group.appendChild(label);
		clusterLayer.appendChild(group);

		// Size the caption tab to the rendered caption so it never clips.
		const captionWidth = label.getComputedTextLength();
		const tab = svgElement("path", {
			class: "subcluster-tab",
			d: chamferedPlate(subcluster.x + 14, subcluster.y - 8, captionWidth + 30, 17, 5),
		});
		const tick = svgElement("rect", {
			class: "subcluster-tick",
			x: subcluster.x + 21,
			y: subcluster.y - 0.8,
			width: 7,
			height: 1.6,
		});
		group.insertBefore(tick, label);
		group.insertBefore(tab, tick);
	});
}

function routePath(from, to) {
	const dx = to.x - from.x;
	const dy = to.y - from.y;
	const distance = Math.sqrt(dx * dx + dy * dy);
	if (distance < 180) {
		return "M " + from.x + " " + from.y + " L " + to.x + " " + to.y;
	}
	const bend = Math.min(70, distance * 0.12);
	const midX = (from.x + to.x) / 2 - (dy / distance) * bend;
	const midY = (from.y + to.y) / 2 + (dx / distance) * bend;
	return "M " + from.x + " " + from.y + " Q " + midX + " " + midY + " " + to.x + " " + to.y;
}

function renderRoutes() {
	routeLayer.replaceChildren();
	ROUTES.forEach(function (route) {
		const from = LOCATION_BY_ID.get(route.from);
		const to = LOCATION_BY_ID.get(route.to);
		if (!from || !to) return;
		const fromVisible = mapLocationVisible(from);
		const toVisible = mapLocationVisible(to);
		if (!fromVisible || !toVisible) return;
		const path = svgElement("path", {
			class: "map-route kind-" + route.kind,
			d: routePath(from, to),
			"data-from": route.from,
			"data-to": route.to,
			"aria-hidden": "true",
		});
		routeLayer.appendChild(path);
	});
}

function renderNodes() {
	nodeLayer.replaceChildren();
	LOCATIONS.forEach(function (location) {
		if (!locationVisible(location)) return;
		const dimensions = nodeDimensions(location);
		const lines = splitLabel(location.name);
		const left = -dimensions.w / 2;
		const top = -dimensions.h / 2;
		const cut = location.type === "special" ? 13 : 9;
		const group = svgElement("g", {
			class: "map-node type-" + location.type,
			transform: "translate(" + location.x + " " + location.y + ")",
			tabindex: "0",
			role: "button",
			"aria-label":
				location.name +
				", " +
				(TYPE_LABELS[location.type] || location.type) +
				", map release Version " +
				location.introducedVersion,
			"data-id": location.id,
			"data-territory-key": location.territory || "none",
		});
		group.appendChild(
			svgElement("path", {
				class: "node-body",
				d: chamferedPlate(left, top, dimensions.w, dimensions.h, cut),
			})
		);
		group.appendChild(
			svgElement("path", {
				class: "node-accent",
				d: plateAccent(left, top, dimensions.w, dimensions.h, cut, 3.2, 13),
			})
		);
		group.appendChild(
			svgElement("path", {
				class: "node-focus",
				d: cornerBrackets(left - 4, top - 4, dimensions.w + 8, dimensions.h + 8, 8),
			})
		);

		const label = svgElement("text", { class: "node-label" });
		if (lines.length === 1) {
			const text = svgElement("tspan", { x: 0, y: -2 });
			text.textContent = lines[0];
			label.appendChild(text);
		} else {
			const first = svgElement("tspan", { x: 0, y: -8 });
			first.textContent = lines[0];
			const second = svgElement("tspan", { x: 0, y: 4 });
			second.textContent = lines[1];
			label.append(first, second);
		}
		group.appendChild(label);
		const type = svgElement("text", { class: "node-type", x: 0, y: dimensions.h / 2 - 7 });
		type.textContent = plateTypeLabel(location);
		group.appendChild(type);

		if (state.visited.has(location.id) || state.wishlist.has(location.id)) {
			const markerX = dimensions.w / 2 - 8;
			const markerY = -dimensions.h / 2 + 7;
			group.appendChild(
				svgElement("path", {
					class: "status-marker " + (state.visited.has(location.id) ? "visited" : "wishlist"),
					d:
						"M " +
						markerX +
						" " +
						(markerY - 4.6) +
						" L " +
						(markerX + 4.6) +
						" " +
						markerY +
						" L " +
						markerX +
						" " +
						(markerY + 4.6) +
						" L " +
						(markerX - 4.6) +
						" " +
						markerY +
						" Z",
				})
			);
		}

		group.addEventListener("pointerenter", function (event) {
			state.hoveredId = location.id;
			updateHighlights();
			showTooltip(location, event);
		});
		group.addEventListener("pointermove", function (event) {
			positionTooltip(event);
		});
		group.addEventListener("pointerleave", function () {
			state.hoveredId = null;
			updateHighlights();
			hideTooltip();
		});
		group.addEventListener("click", function (event) {
			event.stopPropagation();
			toggleLocation(location.id);
		});
		group.addEventListener("keydown", function (event) {
			if (event.key === "Enter" || event.key === " ") {
				event.preventDefault();
				toggleLocation(location.id);
			}
		});
		nodeLayer.appendChild(group);
	});
	updateHighlights();
}

function updateHighlights() {
	const focusId = state.hoveredId || (state.selectedId !== "solaris3" ? state.selectedId : null);
	const connected = new Set();
	if (focusId) {
		ROUTES.forEach(function (route) {
			if (route.from === focusId) connected.add(route.to);
			if (route.to === focusId) connected.add(route.from);
		});
	}

	nodeLayer.querySelectorAll(".map-node").forEach(function (node) {
		const id = node.dataset.id;
		const inHierarchy =
			focusId &&
			getAncestors(LOCATION_BY_ID.get(id)).some(function (item) {
				return item.id === focusId;
			});
		node.classList.toggle("is-selected", id === state.selectedId);
		node.setAttribute("aria-pressed", String(id === state.selectedId));
		node.classList.toggle("is-connected", connected.has(id));
		node.classList.toggle("is-dim", Boolean(focusId) && !inHierarchy && !connected.has(id));
	});

	routeLayer.querySelectorAll(".map-route").forEach(function (route) {
		const active = route.dataset.from === focusId || route.dataset.to === focusId;
		route.classList.toggle("is-active", active);
		route.classList.toggle("is-dim", Boolean(focusId) && !active);
	});
}

function showTooltip(location, event) {
	const territory = TERRITORY_LABELS[location.territory];
	tooltip.innerHTML =
		"<strong>" +
		escapeHtml(location.name) +
		"</strong>" +
		"<span>" +
		escapeHtml(TYPE_LABELS[location.type] || location.type) +
		"</span>" +
		"<span>" +
		(territory ? escapeHtml(territory) + " · " : "") +
		"MAP V" +
		escapeHtml(location.introducedVersion) +
		"</span>";
	tooltip.classList.add("visible");
	positionTooltip(event);
}

function positionTooltip(event) {
	const bounds = stage.getBoundingClientRect();
	const tooltipWidth = tooltip.offsetWidth || 220;
	const tooltipHeight = tooltip.offsetHeight || 62;
	let x = event.clientX - bounds.left;
	let y = event.clientY - bounds.top;
	if (x + tooltipWidth + 22 > bounds.width) x -= tooltipWidth + 24;
	if (y + tooltipHeight + 22 > bounds.height) y -= tooltipHeight + 24;
	tooltip.style.left = Math.max(4, x) + "px";
	tooltip.style.top = Math.max(4, y) + "px";
}

function hideTooltip() {
	tooltip.classList.remove("visible");
}

function renderMap() {
	state.hoveredId = null;
	hideTooltip();
	const selected = LOCATION_BY_ID.get(state.selectedId);
	if (selected && selected.id !== "solaris3" && !mapLocationVisible(selected)) {
		state.selectedId = "solaris3";
		renderDetails();
	}
	renderClusters();
	renderRoutes();
	renderNodes();
	updateProgress();
}

function mapLocationVisible(location) {
	if (location.render === "node") return locationVisible(location);
	return LOCATIONS.some(function (child) {
		return (
			locationVisible(child) &&
			getAncestors(child).some(function (ancestor) {
				return ancestor.id === location.id;
			})
		);
	});
}

function connectionDetails(id) {
	return ROUTES.filter(function (route) {
		return route.from === id || route.to === id;
	})
		.map(function (route) {
			const otherId = route.from === id ? route.to : route.from;
			return {
				location: LOCATION_BY_ID.get(otherId),
				kind: route.kind,
				label: route.label,
				sourceIds: route.sourceIds,
			};
		})
		.filter(function (item) {
			return item.location;
		});
}

function isTrackable(location) {
	return location && location.render === "node";
}

function renderDetails() {
	const location = LOCATION_BY_ID.get(state.selectedId) || LOCATION_BY_ID.get("solaris3");
	if (location.id === "solaris3") {
		detailContent.innerHTML =
			"<div class='empty-detail'>" +
			"<div class='planet-orbit' aria-hidden='true'></div>" +
			"<div class='eyebrow'>You are here</div>" +
			"<h2>Solaris-3</h2>" +
			"<p>Select any node to answer three questions at once: what kind of place is it, what contains it, and what connects directly to it.</p>" +
			"<div class='fact-row'>" +
			"<span class='fact-pill'>Schematic atlas</span>" +
			"</div>" +
			"<div class='detail-section'>" +
			"<h3>Reading the lines</h3>" +
			"<div class='legend'>" +
			"<div class='legend-item'><span class='legend-symbol'></span>Land / continuity</div>" +
			"<div class='legend-item'><span class='legend-symbol sea'></span>Sea / long range</div>" +
			"<div class='legend-item'><span class='legend-symbol vertical'></span>Vertical layer</div>" +
			"<div class='legend-item'><span class='legend-symbol air'></span>Air crossing</div>" +
			"<div class='legend-item'><span class='legend-symbol special'></span>Special access</div>" +
			"</div>" +
			"</div>" +
			"</div>";
		return;
	}

	const ancestors = getAncestors(location);
	const breadcrumbs = ancestors
		.map(function (item, index) {
			const separator = index ? "<span class='crumb-separator'>→</span>" : "";
			return (
				separator +
				"<button type='button' data-breadcrumb='" +
				escapeHtml(item.id) +
				"'>" +
				escapeHtml(item.name) +
				"</button>"
			);
		})
		.join("");
	const connections = connectionDetails(location.id);
	const children = LOCATIONS.filter(function (child) {
		return child.parentId === location.id;
	});
	const childrenHtml = children
		.map(function (child) {
			return (
				"<button class='connection-chip' type='button' data-connect='" +
				escapeHtml(child.id) +
				"'>" +
				escapeHtml(child.name) +
				"</button>"
			);
		})
		.join("");
	const connectionHtml = connections.length
		? connections
				.map(function (item) {
					return (
						"<button class='connection-chip' type='button' data-connect='" +
						escapeHtml(item.location.id) +
						"'>" +
						escapeHtml(item.location.name) +
						"<span>" +
						escapeHtml(item.label) +
						"</span></button>"
					);
				})
				.join("")
		: "<span class='detail-summary'>No direct route is encoded at this schematic level.</span>";
	const visibleStory = location.storyNotes.filter(function (note) {
		return note.level <= state.storyLevel;
	});
	const hiddenStoryCount = location.storyNotes.length - visibleStory.length;
	let storyHtml = visibleStory
		.map(function (note) {
			return (
				"<div class='context-card'><span class='context-level'>Story level " +
				note.level +
				"</span>" +
				escapeHtml(note.text) +
				"</div>"
			);
		})
		.join("");
	if (hiddenStoryCount > 0) {
		storyHtml +=
			"<div class='context-card'><span class='context-level'>Hidden in spoiler-safe mode</span>" +
			hiddenStoryCount +
			" additional context note" +
			(hiddenStoryCount === 1 ? "" : "s") +
			".</div>";
	}
	const characterHtml = location.characters.length
		? "<section class='detail-section'><h3>Character associations</h3><div class='character-list'>" +
			location.characters
				.map(function (name) {
					return "<span class='character-chip'>" + escapeHtml(name) + "</span>";
				})
				.join("") +
			"</div></section>"
		: "";
	const sourceIds = new Set(
		location.sourceIds.concat(
			connections.flatMap(function (item) {
				return item.sourceIds;
			})
		)
	);
	const sourceHtml = Array.from(sourceIds)
		.map(function (sourceId) {
			const source = SOURCE_BY_ID.get(sourceId);
			if (!source) return "";
			return (
				"<a class='source-link' href='" +
				escapeHtml(source.url) +
				"' target='_blank' rel='noreferrer'>" +
				escapeHtml(source.title) +
				" ↗</a>"
			);
		})
		.join("");
	const statusHtml = isTrackable(location)
		? "<section class='detail-section'><h3>My exploration</h3><div class='status-actions'>" +
			"<button class='status-button' type='button' data-status='visited' aria-pressed='" +
			state.visited.has(location.id) +
			"'>◆ Visited</button>" +
			"<button class='status-button' type='button' data-status='wishlist' aria-pressed='" +
			state.wishlist.has(location.id) +
			"'>◇ Want to explore</button>" +
			"</div></section>"
		: "";

	const territoryLabel = TERRITORY_LABELS[location.territory];
	const readoutHtml =
		"<dl class='readout'>" +
		"<div><dt>Class</dt><dd>" +
		escapeHtml(TYPE_LABELS[location.type] || location.type) +
		"</dd></div>" +
		(territoryLabel
			? "<div data-territory-key='" +
				escapeHtml(location.territory) +
				"'><dt>Territory</dt>" +
				"<dd><span class='territory-dot' aria-hidden='true'></span>" +
				escapeHtml(territoryLabel) +
				"</dd></div>"
			: "") +
		"<div><dt>Map release</dt><dd class='mono'>V" +
		escapeHtml(location.introducedVersion) +
		"</dd></div>" +
		"</dl>";

	detailContent.innerHTML =
		"<nav class='breadcrumb' aria-label='Location hierarchy'>" +
		breadcrumbs +
		"</nav>" +
		"<div class='detail-hero'>" +
		"<div class='eyebrow'>Where am I?</div>" +
		"<h2>" +
		escapeHtml(location.name) +
		"</h2>" +
		"<p class='detail-summary'>" +
		escapeHtml(location.description) +
		"</p>" +
		"</div>" +
		readoutHtml +
		(childrenHtml
			? "<section class='detail-section'><h3>Places within this location</h3><div class='connection-list'>" +
				childrenHtml +
				"</div></section>"
			: "") +
		"<section class='detail-section'><h3>Direct connections in this atlas</h3><div class='connection-list'>" +
		connectionHtml +
		"</div></section>" +
		(location.storyNotes.length
			? "<section class='detail-section'><h3>Story context</h3>" + storyHtml + "</section>"
			: "") +
		characterHtml +
		statusHtml +
		(sourceHtml
			? "<section class='detail-section'><h3>Checked against</h3><div class='source-list'>" +
				sourceHtml +
				"</div></section>"
			: "");

	detailContent.querySelectorAll("[data-breadcrumb]").forEach(function (button) {
		button.addEventListener("click", function () {
			selectLocation(button.dataset.breadcrumb, true);
		});
	});
	detailContent.querySelectorAll("[data-connect]").forEach(function (button) {
		button.addEventListener("click", function () {
			selectLocation(button.dataset.connect, true);
		});
	});
	detailContent.querySelectorAll("[data-status]").forEach(function (button) {
		button.addEventListener("click", function () {
			toggleStatus(location.id, button.dataset.status);
		});
	});
}

function toggleStatus(id, status) {
	if (status === "visited") {
		if (state.visited.has(id)) {
			state.visited.delete(id);
		} else {
			state.visited.add(id);
			state.wishlist.delete(id);
		}
	} else {
		if (state.wishlist.has(id)) {
			state.wishlist.delete(id);
		} else {
			state.wishlist.add(id);
			state.visited.delete(id);
		}
	}
	saveState();
	renderNodes();
	renderDetails();
	updateProgress();
}

function updateProgress() {
	const trackable = LOCATIONS.filter(isTrackable);
	const validVisited = Array.from(state.visited).filter(function (id) {
		return trackable.some(function (location) {
			return location.id === id;
		});
	}).length;
	const validWishlist = Array.from(state.wishlist).filter(function (id) {
		return trackable.some(function (location) {
			return location.id === id;
		});
	}).length;
	document.getElementById("progressCount").textContent = validVisited + " / " + trackable.length;
	document.getElementById("wishlistCount").textContent = validWishlist;
	document.getElementById("progressFill").style.width =
		(trackable.length ? (validVisited / trackable.length) * 100 : 0) + "%";
}

function revealLocation(location) {
	if (!location) return;
	if (location.territory) {
		state.territory = "all";
		updatePressedGroup("#territoryFilters", "territory", "all");
	}
	if (location.render !== "node") {
		state.eras = new Set(ERA_KEYS);
		document.querySelectorAll("[data-era]").forEach(function (button) {
			button.setAttribute("aria-pressed", "true");
		});
	} else if (!versionMatches(location.introducedVersion)) {
		const era = eraOf(location.introducedVersion);
		state.eras.add(era);
		const eraButton = document.querySelector("[data-era='" + era + "']");
		if (eraButton) eraButton.setAttribute("aria-pressed", "true");
	}
	if (location.render === "node") {
		state.types.add(typeGroup(location));
		const typeButton = document.querySelector("[data-type='" + typeGroup(location) + "']");
		if (typeButton) typeButton.setAttribute("aria-pressed", "true");
		if (location.lod > 1) {
			state.view = "explorer";
			updatePressedGroup(".segmented", "view", "explorer");
		}
	} else {
		state.types = new Set(["region", "settlement", "area", "special"]);
		document.querySelectorAll("[data-type]").forEach(function (button) {
			button.setAttribute("aria-pressed", "true");
		});
	}
	renderMap();
}

function selectLocation(id, focus) {
	const location = LOCATION_BY_ID.get(id);
	if (!location) return;
	if (!mapLocationVisible(location)) revealLocation(location);
	state.selectedId = id;
	state.hoveredId = null;
	hideTooltip();
	renderDetails();
	updateHighlights();
	if (focus) focusLocation(location);
	if (window.innerWidth <= 940) {
		if (!detailPanel.classList.contains("open")) {
			detailReturnFocus = document.activeElement.closest(".search-result")
				? searchInput
				: document.activeElement;
		}
		detailPanel.classList.add("open");
		document.getElementById("closeDetails").focus({ preventScroll: true });
	}
}

// Returns to the Solaris-3 overview without moving the camera.
function clearSelection() {
	state.selectedId = "solaris3";
	state.hoveredId = null;
	hideTooltip();
	renderDetails();
	updateHighlights();
	if (detailPanel.classList.contains("open")) closeDetails();
}

function toggleLocation(id) {
	if (state.selectedId === id) {
		clearSelection();
	} else {
		selectLocation(id, false);
	}
}

function focusLocation(location) {
	if (location.id === "solaris3") {
		animateView(HOME_VIEW);
		return;
	}
	const cluster = CLUSTERS.find(function (item) {
		return item.id === location.id;
	});
	if (cluster) {
		animateView({
			x: cluster.x - 20,
			y: cluster.y - 20,
			w: cluster.w + 40,
			h: cluster.h + 40,
		});
		return;
	}
	const subcluster = SUBCLUSTERS.find(function (item) {
		return item.id === location.id;
	});
	if (subcluster) {
		animateView({
			x: subcluster.x - 30,
			y: subcluster.y - 30,
			w: Math.max(430, subcluster.w + 60),
			h: Math.max(280, subcluster.h + 60),
		});
		return;
	}
	const desiredW = location.lod > 1 ? 420 : 560;
	const ratio = Math.max(0.65, svg.clientWidth / Math.max(1, svg.clientHeight));
	const desiredH = desiredW / ratio;
	animateView({
		x: location.x - desiredW / 2,
		y: location.y - desiredH / 2,
		w: desiredW,
		h: desiredH,
	});
}

function updatePressedGroup(selector, dataKey, value) {
	document.querySelectorAll(selector + " [data-" + dataKey + "]").forEach(function (button) {
		button.setAttribute("aria-pressed", String(button.dataset[dataKey] === value));
	});
}

function sourceRegister() {
	document.getElementById("sourceRegister").innerHTML = SOURCES.map(function (source) {
		return (
			"<a href='" +
			escapeHtml(source.url) +
			"' target='_blank' rel='noreferrer'><strong>" +
			escapeHtml(source.title) +
			"</strong><span>" +
			escapeHtml(source.note) +
			"</span></a>"
		);
	}).join("");
}

function normalizeSearch(value) {
	return String(value)
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/[^a-z0-9]+/g, " ")
		.trim();
}

function searchLocations(query) {
	const normalized = normalizeSearch(query);
	if (!normalized) return [];
	return LOCATIONS.map(function (location) {
		const fields = [
			location.name,
			TYPE_LABELS[location.type] || "",
			location.description,
			location.introducedVersion,
		].concat(location.aliases, location.characters);
		const haystack = normalizeSearch(fields.join(" "));
		let score = 0;
		if (normalizeSearch(location.name) === normalized) score += 100;
		if (normalizeSearch(location.name).startsWith(normalized)) score += 60;
		if (haystack.includes(normalized)) score += 25;
		normalized.split(" ").forEach(function (token) {
			if (haystack.includes(token)) score += 3;
		});
		return { location: location, score: score };
	})
		.filter(function (item) {
			return item.score > 0 && item.location.id !== "solaris3";
		})
		.sort(function (a, b) {
			return b.score - a.score || a.location.name.localeCompare(b.location.name);
		})
		.slice(0, 9);
}

function renderSearchResults() {
	const query = searchInput.value;
	const results = searchLocations(query);
	searchClear.classList.toggle("visible", Boolean(query));
	searchCursor = -1;
	searchInput.removeAttribute("aria-activedescendant");
	if (!query) {
		closeSearch();
		searchResults.replaceChildren();
		return;
	}
	searchResults.classList.add("open");
	searchInput.setAttribute("aria-expanded", "true");
	positionSearchResults();
	if (!results.length) {
		searchResults.innerHTML =
			"<div class='search-empty'>No place found. Try a region, city, alternate spelling, or associated character.</div>";
		return;
	}
	searchResults.innerHTML = results
		.map(function (result, index) {
			const location = result.location;
			return (
				"<button class='search-result' id='search-option-" +
				index +
				"' type='button' role='option' aria-selected='false' data-result-id='" +
				escapeHtml(location.id) +
				"' data-index='" +
				index +
				"'>" +
				"<strong>" +
				escapeHtml(location.name) +
				"</strong>" +
				"<span>" +
				escapeHtml(TYPE_LABELS[location.type] || location.type) +
				"</span>" +
				"<span class='result-version'>V" +
				escapeHtml(location.introducedVersion) +
				"</span>" +
				"</button>"
			);
		})
		.join("");
	searchResults.querySelectorAll("[data-result-id]").forEach(function (button) {
		button.addEventListener("click", function () {
			const id = button.dataset.resultId;
			closeSearch();
			selectLocation(id, true);
		});
	});
}

function navigateSearch(direction) {
	if (!searchResults.classList.contains("open")) renderSearchResults();
	const buttons = Array.from(searchResults.querySelectorAll(".search-result"));
	if (!buttons.length) return;
	searchCursor =
		searchCursor < 0
			? direction > 0
				? 0
				: buttons.length - 1
			: (searchCursor + direction + buttons.length) % buttons.length;
	buttons.forEach(function (button, index) {
		button.classList.toggle("active", index === searchCursor);
		button.setAttribute("aria-selected", String(index === searchCursor));
	});
	searchInput.setAttribute("aria-activedescendant", buttons[searchCursor].id);
	buttons[searchCursor].scrollIntoView({ block: "nearest" });
}

function closeSearch() {
	searchResults.classList.remove("open");
	searchInput.setAttribute("aria-expanded", "false");
	searchInput.removeAttribute("aria-activedescendant");
	searchCursor = -1;
}

function positionSearchResults() {
	const bounds = searchInput.closest(".search-box").getBoundingClientRect();
	const mobile = window.innerWidth <= 680;
	const railTop = document.querySelector(".control-rail").getBoundingClientRect().top;
	searchResults.style.left =
		Math.max(8, Math.min(bounds.left, window.innerWidth - bounds.width - 8)) + "px";
	searchResults.style.width = bounds.width + "px";
	searchResults.style.right = "auto";
	searchResults.style.top = mobile ? "auto" : bounds.bottom + 7 + "px";
	searchResults.style.bottom = mobile ? window.innerHeight - railTop + 8 + "px" : "auto";
	searchResults.style.maxHeight =
		Math.max(60, Math.min(320, mobile ? railTop - 85 : window.innerHeight - bounds.bottom - 15)) +
		"px";
}

window.addEventListener("resize", positionSearchResults);
document.querySelector(".control-rail").addEventListener("scroll", function () {
	// Focusing search can scroll it back into view after a mobile filter change.
	// That scroll event can arrive after the first results have opened.
	if (!searchResults.classList.contains("open")) return;
	const bounds = searchInput.getBoundingClientRect();
	if (
		window.innerWidth <= 680 &&
		document.activeElement === searchInput &&
		bounds.right > 0 &&
		bounds.left < window.innerWidth
	) {
		positionSearchResults();
	} else {
		closeSearch();
	}
});

function setViewBox(next) {
	const ratio = next.w / next.h;
	const fitW = VIEW_MAX_H * ratio;
	const w = Math.max(Math.min(VIEW_MIN_W, fitW), Math.min(VIEW_MAX_W, fitW, next.w));
	const h = w / ratio;
	const padding = 80;
	const x = Math.max(-padding, Math.min(WORLD.w + padding - w, next.x));
	const y = Math.max(-padding, Math.min(WORLD.h + padding - h, next.y));
	viewBox = { x: x, y: y, w: w, h: h };
	svg.setAttribute("viewBox", [x, y, w, h].join(" "));
}

function animateView(target) {
	if (viewAnimation) cancelAnimationFrame(viewAnimation);
	const start = Object.assign({}, viewBox);
	const startTime = performance.now();
	const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 420;
	function frame(now) {
		const raw = Math.min(1, (now - startTime) / duration);
		const eased = 1 - Math.pow(1 - raw, 3);
		setViewBox({
			x: start.x + (target.x - start.x) * eased,
			y: start.y + (target.y - start.y) * eased,
			w: start.w + (target.w - start.w) * eased,
			h: start.h + (target.h - start.h) * eased,
		});
		viewAnimation = raw < 1 ? requestAnimationFrame(frame) : null;
	}
	viewAnimation = requestAnimationFrame(frame);
}

function clientToWorld(clientX, clientY) {
	return new DOMPoint(clientX, clientY).matrixTransform(svg.getScreenCTM().inverse());
}

function zoomAt(factor, clientX, clientY) {
	if (viewAnimation) cancelAnimationFrame(viewAnimation);
	viewAnimation = null;
	const rect = svg.getBoundingClientRect();
	const anchorX = clientX == null ? rect.left + rect.width / 2 : clientX;
	const anchorY = clientY == null ? rect.top + rect.height / 2 : clientY;
	const point = clientToWorld(anchorX, anchorY);
	const maxW = Math.min(VIEW_MAX_W, (VIEW_MAX_H * viewBox.w) / viewBox.h);
	const nextW = Math.max(Math.min(VIEW_MIN_W, maxW), Math.min(maxW, viewBox.w * factor));
	const nextH = (viewBox.h * nextW) / viewBox.w;
	const px = (point.x - viewBox.x) / viewBox.w;
	const py = (point.y - viewBox.y) / viewBox.h;
	setViewBox({
		x: point.x - nextW * px,
		y: point.y - nextH * py,
		w: nextW,
		h: nextH,
	});
}

svg.addEventListener(
	"wheel",
	function (event) {
		event.preventDefault();
		zoomAt(event.deltaY > 0 ? 1.12 : 0.89, event.clientX, event.clientY);
	},
	{ passive: false }
);

svg.addEventListener("pointerdown", function (event) {
	if (event.button !== 0 || !event.isPrimary) return;
	if (event.target.closest(".map-node") || event.target.closest(".cluster-title")) return;
	if (viewAnimation) cancelAnimationFrame(viewAnimation);
	svg.setPointerCapture(event.pointerId);
	pointerDrag = {
		id: event.pointerId,
		clientX: event.clientX,
		clientY: event.clientY,
		scale: svg.getScreenCTM().a,
		view: Object.assign({}, viewBox),
	};
	svg.classList.add("dragging");
});

svg.addEventListener("pointermove", function (event) {
	if (!pointerDrag || pointerDrag.id !== event.pointerId) return;
	const screenDx = event.clientX - pointerDrag.clientX;
	const screenDy = event.clientY - pointerDrag.clientY;
	if (Math.hypot(screenDx, screenDy) > CLICK_TOLERANCE) pointerDrag.moved = true;
	const dx = screenDx / pointerDrag.scale;
	const dy = screenDy / pointerDrag.scale;
	setViewBox({
		x: pointerDrag.view.x - dx,
		y: pointerDrag.view.y - dy,
		w: pointerDrag.view.w,
		h: pointerDrag.view.h,
	});
});

function endDrag(event) {
	if (!pointerDrag || pointerDrag.id !== event.pointerId) return;
	pointerDrag = null;
	svg.classList.remove("dragging");
}

// Presses that reach the drag handler missed every node and region title, so
// one that ends without panning is a click on empty map.
svg.addEventListener("pointerup", function (event) {
	const clicked = pointerDrag && pointerDrag.id === event.pointerId && !pointerDrag.moved;
	endDrag(event);
	if (clicked && state.selectedId !== "solaris3") clearSelection();
});
svg.addEventListener("pointercancel", endDrag);
svg.addEventListener("lostpointercapture", endDrag);

document.getElementById("zoomIn").addEventListener("click", function () {
	zoomAt(0.82);
});
document.getElementById("zoomOut").addEventListener("click", function () {
	zoomAt(1.2);
});
document.getElementById("resetView").addEventListener("click", function () {
	animateView(HOME_VIEW);
	clearSelection();
});

document.querySelectorAll("[data-view]").forEach(function (button) {
	button.addEventListener("click", function () {
		state.view = button.dataset.view;
		updatePressedGroup(".segmented", "view", state.view);
		renderMap();
	});
});

document.querySelectorAll("[data-territory]").forEach(function (button) {
	button.addEventListener("click", function () {
		state.territory = button.dataset.territory;
		updatePressedGroup("#territoryFilters", "territory", state.territory);
		renderMap();
		if (state.territory === "all") {
			animateView(HOME_VIEW);
		} else {
			const cluster = CLUSTERS.find(function (item) {
				return item.id === state.territory;
			});
			if (cluster) focusLocation(LOCATION_BY_ID.get(cluster.id));
		}
	});
});

document.querySelectorAll("[data-type]").forEach(function (button) {
	button.addEventListener("click", function () {
		const type = button.dataset.type;
		if (state.types.has(type)) {
			if (state.types.size > 1) state.types.delete(type);
		} else {
			state.types.add(type);
		}
		button.setAttribute("aria-pressed", String(state.types.has(type)));
		renderMap();
	});
});

document.querySelectorAll("[data-era]").forEach(function (button) {
	button.addEventListener("click", function () {
		const era = button.dataset.era;
		if (state.eras.has(era)) {
			if (state.eras.size > 1) state.eras.delete(era);
		} else {
			state.eras.add(era);
		}
		button.setAttribute("aria-pressed", String(state.eras.has(era)));
		renderMap();
	});
});

searchInput.addEventListener("input", renderSearchResults);
searchInput.addEventListener("keydown", function (event) {
	if (event.key === "ArrowDown") {
		event.preventDefault();
		navigateSearch(1);
	} else if (event.key === "ArrowUp") {
		event.preventDefault();
		navigateSearch(-1);
	} else if (event.key === "Enter" && searchResults.classList.contains("open")) {
		event.preventDefault();
		const button = searchResults.querySelector("[data-index='" + Math.max(0, searchCursor) + "']");
		if (button) button.click();
	} else if (event.key === "Escape") {
		closeSearch();
	}
});
searchClear.addEventListener("click", function () {
	searchInput.value = "";
	renderSearchResults();
	searchInput.focus();
});
document.addEventListener("pointerdown", function (event) {
	if (!event.target.closest(".search-wrap") && !searchResults.contains(event.target)) closeSearch();
});

const storyControl = document.getElementById("storyControl");
const storyState = document.getElementById("storyState");
function updateStoryControl() {
	const revealed = state.storyLevel > 1;
	storyControl.setAttribute("aria-pressed", String(revealed));
	storyState.textContent = revealed ? "Revealed" : "Safe";
}
storyControl.addEventListener("click", function () {
	if (state.storyLevel > 1) {
		state.storyLevel = 1;
		saveState();
		updateStoryControl();
		renderDetails();
	} else {
		document.getElementById("storyDialog").showModal();
	}
});
document.getElementById("confirmStory").addEventListener("click", function () {
	state.storyLevel = 3;
	saveState();
	updateStoryControl();
	renderDetails();
	document.getElementById("storyDialog").close();
});

document.getElementById("guideButton").addEventListener("click", function () {
	document.getElementById("guideDialog").showModal();
});
document.getElementById("sourcesButton").addEventListener("click", function () {
	document.getElementById("sourcesDialog").showModal();
});
document.querySelectorAll("[data-close-dialog]").forEach(function (button) {
	button.addEventListener("click", function () {
		const dialog = document.getElementById(button.dataset.closeDialog);
		if (dialog) dialog.close();
	});
});
document.querySelectorAll("dialog").forEach(function (dialog) {
	dialog.addEventListener("click", function (event) {
		if (event.target === dialog) dialog.close();
	});
});
function closeDetails() {
	detailPanel.classList.remove("open");
	const target = detailReturnFocus && detailReturnFocus.isConnected ? detailReturnFocus : svg;
	target.focus({ preventScroll: true });
}
document.getElementById("closeDetails").addEventListener("click", closeDetails);
document.addEventListener("keydown", function (event) {
	if (
		event.key === "Escape" &&
		!document.querySelector("dialog[open]") &&
		window.innerWidth <= 940 &&
		detailPanel.classList.contains("open")
	)
		closeDetails();
});

sourceRegister();
updateStoryControl();
renderMap();
renderDetails();
