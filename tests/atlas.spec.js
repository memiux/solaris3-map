const path = require("path");
const { test, expect } = require("@playwright/test");

const atlasUrl = "file://" + path.join(__dirname, "..", "index.html");

test.use({ reducedMotion: "reduce" });

test.beforeEach(async ({ page }) => {
	await page.goto(atlasUrl);
	await page.evaluate(() => localStorage.clear());
	await page.reload();
});

test("loads the atlas and exposes the core geography", async ({ page }) => {
	await expect(page).toHaveTitle(/Solaris-3 Field Atlas/);
	await expect(page.locator(".scope-pill")).toContainText("V4.0");
	await expect(page.locator("#progressCount")).toHaveText("0 / 96");
	await expect(page.getByRole("heading", { name: "Solaris-3", exact: true })).toBeVisible();
	await expect(page.locator(".map-node[data-id='jinzhou']")).toBeVisible();
	await expect(page.locator(".map-node[data-id='ragunna-city']")).toBeVisible();
	await expect(page.locator(".map-node[data-id='startorch-academy']")).toBeVisible();
	await expect(page.locator(".map-node[data-id='xuanyuan-domain']")).toBeVisible();
});

test("character registry covers the curated roster and preserves multi-place associations", async ({
	page,
}) => {
	const issues = await page.evaluate(() => {
		const expectedRoster = [
			"Aalto",
			"Aemeath",
			"Augusta",
			"Baizhi",
			"Brant",
			"Buling",
			"Calcharo",
			"Camellya",
			"Cantarella",
			"Carlotta",
			"Cartethyia",
			"Changli",
			"Chisa",
			"Chixia",
			"Ciaccona",
			"Danjin",
			"Denia",
			"Encore",
			"Galbrena",
			"Hiyuki",
			"Iuno",
			"Jianxin",
			"Jingran",
			"Jinhsi",
			"Jiyan",
			"Lingyang",
			"Lucilla",
			"Lucy",
			"Lumi",
			"Lupa",
			"Luuk Herssen",
			"Lynae",
			"Mornye",
			"Mortefi",
			"Phoebe",
			"Phrolova",
			"Qingxiao",
			"Qiuyuan",
			"Rebecca",
			"Roccia",
			"Rover",
			"Sanhua",
			"Shorekeeper",
			"Sigrika",
			"Suisui",
			"Taoqi",
			"Verina",
			"Xiangli Yao",
			"Yangyang",
			"Yinlin",
			"Youhu",
			"Yuanwu",
			"Zani",
			"Zhezhi",
		];
		const ids = new Set(LOCATIONS.map((location) => location.id));
		const roster = new Set(CHARACTER_ASSOCIATIONS.map((association) => association.character));
		const issues = expectedRoster
			.filter((name) => !roster.has(name))
			.map((name) => "missing character: " + name);
		if (roster.size !== expectedRoster.length) issues.push("unexpected character roster size");
		CHARACTER_ASSOCIATIONS.forEach((association) => {
			if (!ids.has(association.locationId))
				issues.push("missing association location: " + association.locationId);
			if (!SOURCE_BY_ID.has(association.sourceId))
				issues.push("missing association source: " + association.character);
		});
		const associationsFor = (character) =>
			CHARACTER_ASSOCIATIONS.filter((item) => item.character === character).map(
				(item) => item.locationId
			);
		const hasAll = (character, locations) =>
			locations.every((location) => associationsFor(character).includes(location));
		if (!hasAll("Sanhua", ["jinzhou"])) issues.push("Sanhua should resolve to Jinzhou");
		if (!hasAll("Aalto", ["black-shores", "jinzhou"]))
			issues.push("Aalto multi-place association missing");
		if (!hasAll("Encore", ["black-shores", "jinzhou"]))
			issues.push("Encore multi-place association missing");
		if (!hasAll("Chisa", ["chronorift", "shashou-cafe", "startorch-academy"]))
			issues.push("Chisa multi-place association missing");
		if (
			!hasAll("Lucy", ["lahai-roi", "somnoire-night-city"]) ||
			!hasAll("Rebecca", ["lahai-roi", "somnoire-night-city"])
		)
			issues.push("Lahai-Roi or Night City collaboration associations missing");
		if (associationsFor("Lupa").length !== 1 || associationsFor("Lupa")[0] !== "septimont")
			issues.push("Lupa should remain specific to Septimont");
		return issues;
	});
	expect(issues).toEqual([]);

	await page.locator(".map-node[data-id='jinzhou']").click();
	await expect(page.locator("#detailContent")).toContainText("Sanhua");
	await expect(page.locator("#detailContent")).toContainText("Aalto");
	await expect(page.locator("#detailContent")).toContainText("Encore");
});

test("selection shows an exact hierarchy and direct connections", async ({ page }) => {
	await page.locator(".map-node[data-id='jinzhou']").click();
	await expect(page.locator("#detailContent h2")).toHaveText("Jinzhou");
	await expect(page.locator(".breadcrumb")).toContainText("Solaris-3");
	await expect(page.locator(".breadcrumb")).toContainText("Huanglong");
	await expect(page.locator(".breadcrumb")).toContainText("Jinzhou Province");
	await expect(page.locator(".connection-chip[data-connect='central-plains']")).toBeVisible();
});

test("selecting a location again clears the selection by pointer or keyboard", async ({ page }) => {
	const node = page.locator(".map-node[data-id='jinzhou']");
	await node.click();
	await expect(page.locator("#detailContent h2")).toHaveText("Jinzhou");
	await expect(node).toHaveAttribute("aria-pressed", "true");
	await node.click();
	await expect(page.locator("#detailContent h2")).toHaveText("Solaris-3");
	await expect(node).toHaveAttribute("aria-pressed", "false");
	await expect(page.locator(".map-node.is-dim")).toHaveCount(0);

	await node.click();
	await expect(node).toHaveAttribute("aria-pressed", "true");
	await node.press("Enter");
	await expect(node).toHaveAttribute("aria-pressed", "false");
	await expect(page.locator("#detailContent h2")).toHaveText("Solaris-3");
});

test("version and detail filters reveal the intended subsets", async ({ page }) => {
	const legacy = page.getByRole("button", { name: "1.x Huanglong" });
	await expect(legacy).toHaveAttribute("aria-pressed", "true");
	await expect(page.getByRole("button", { name: "2.x Rinascita" })).toHaveAttribute(
		"aria-pressed",
		"true"
	);
	await expect(page.getByRole("button", { name: "3.x Roya" })).toHaveAttribute(
		"aria-pressed",
		"true"
	);

	await legacy.click();
	await expect(page.locator(".map-node[data-id='jinzhou']")).toHaveCount(0);
	await expect(page.locator(".map-node[data-id='ragunna-city']")).toBeVisible();

	await legacy.click();
	// Explorer is the default detail level, so the 1.0 settlement returns with its era.
	await expect(page.getByRole("button", { name: "Explorer" })).toHaveAttribute(
		"aria-pressed",
		"true"
	);
	await expect(page.locator(".map-node[data-id='qichi-village']")).toBeVisible();

	await page.getByRole("button", { name: "Core map" }).click();
	await expect(page.locator(".map-node[data-id='qichi-village']")).toHaveCount(0);
	await expect(page.locator(".map-node[data-id='jinzhou']")).toBeVisible();

	await page.getByRole("button", { name: "Explorer" }).click();
	await expect(page.locator(".map-node[data-id='qichi-village']")).toBeVisible();
});

test("the dream realm is kept apart from physical territories", async ({ page }) => {
	await page.getByRole("button", { name: "Somnoire", exact: true }).click();
	// The realm frame carries only its own places; no territory node survives the filter.
	await expect(page.locator(".map-node[data-id='somnoire-night-city']")).toBeVisible();
	await expect(page.locator(".map-node[data-id='cherry-blossom-market']")).toBeVisible();
	await expect(page.locator(".map-node[data-id='jinzhou']")).toHaveCount(0);
	await expect(page.locator(".map-node[data-id='startorch-academy']")).toHaveCount(0);

	await page.locator(".map-node[data-id='somnoire-night-city']").click();
	const breadcrumb = page.locator(".breadcrumb");
	await expect(breadcrumb).toContainText("Solaris-3");
	await expect(breadcrumb).toContainText("The Somnoire");
	await expect(breadcrumb).not.toContainText("Roya Frostlands");
	// The one sourced way in is the door that opened at Startorch Academy.
	await expect(page.locator(".connection-chip[data-connect='startorch-academy']")).toContainText(
		"Somnoire door"
	);
	await expect(page.locator("#detailContent")).toContainText("V3.4");
});

test("search finds the collaboration area by its short name and keeps it out of Huanglong", async ({
	page,
}) => {
	await page.locator("#searchInput").fill("Night City");
	await page.locator("#searchResults [role='option']").first().click();
	await expect(page.locator("#detailContent h2")).toHaveText("Somnoire: Night City");
	await expect(page.locator("#detailContent")).toContainText("The Somnoire");
});

test("the Xuanyuan Domain resolves to the hold whose mainframe holds it", async ({ page }) => {
	await page.locator(".map-node[data-id='xuanyuan-domain']").click();
	const breadcrumb = page.locator(".breadcrumb");
	await expect(breadcrumb).toContainText("Huanglong");
	await expect(breadcrumb).toContainText("Mengzhou Province");
	await expect(breadcrumb).toContainText("Land of Xuanfang");
	await expect(breadcrumb).toContainText("Xuanfang Hold");
	await expect(page.locator("#detailContent")).toContainText("control mainframe");
});

test("the Nexus sits under the Hold and leads to Mengxuan Vale via its hierarchy", async ({
	page,
}) => {
	await page.locator("[data-id='simulacrum-nexus']").click();
	await expect(page.locator(".readout")).toContainText("V3.7");
	await expect(page.locator("[data-connect='xuanfang-hold']")).toContainText("Manifold Sanctum");
	await expect(page.locator("[data-id='xuanfang-hold']")).toHaveClass(/is-connected/);
	await expect(page.locator(".map-route.kind-special.is-active")).toHaveAttribute(
		"data-to",
		"simulacrum-nexus"
	);
	await expect(page.locator(".connection-list").first().locator("button")).toHaveCount(7);
	await page.locator("[data-connect='heart-of-stillness']").click();
	await page.locator("[data-connect='mengxuan-vale']").click();
	await expect(page.locator(".breadcrumb button")).toHaveText([
		"Solaris-3",
		"Huanglong",
		"Mengzhou Province",
		"Land of Xuanfang",
		"Xuanfang Hold",
		"Simulacrum Nexus of Mengzhou",
		"Heart of Stillness",
		"Mengxuan Vale",
	]);
});

test("Train of Souls interiors stay separate from the Night City door", async ({ page }) => {
	await page.locator("[data-territory='somnoire']").click();
	await page.locator("[data-id='train-of-souls']").click();
	await expect(page.locator(".readout")).toContainText("V3.8");
	await expect(page.locator(".connection-chip")).toHaveText([
		"Conservatory",
		"Lounge",
		"Private Compartments",
		"Meta's Quarters",
	]);
	await expect(page.locator("[data-connect='startorch-academy']")).toHaveCount(0);
	await page.locator("[data-connect='train-lounge']").click();
	await expect(page.locator(".breadcrumb button")).toHaveText([
		"Solaris-3",
		"The Somnoire",
		"Train of Souls",
		"Lounge",
	]);
	await page.getByRole("button", { name: "Core map" }).click();
	await expect(page.locator(".map-node")).toHaveCount(2);
	await expect(page.locator("[data-id='train-of-souls']")).toBeVisible();
});

test("4.x alone shows Sierra Buffalo and its underwater route", async ({ page }) => {
	await expect(page.locator("[data-era][aria-pressed='true']")).toHaveCount(4);
	for (const era of ["legacy", "2x", "3x"]) await page.locator(`[data-era='${era}']`).click();
	await expect(page.locator(".map-node")).toHaveCount(14);
	await expect(page.locator(".map-node[data-territory-key='new-federation']")).toHaveCount(14);
	await page.locator("[data-id='old-eden']").click();
	await expect(page.locator(".breadcrumb button")).toHaveText([
		"Solaris-3",
		"New Federation",
		"Sierra Buffalo",
		"Sunken Deep",
		"Old Eden",
	]);
	await expect(page.locator(".readout")).toContainText("V4.0");
	await expect(page.locator("[data-connect='archspring-waterpath']")).toContainText(
		"underwater passage"
	);
	await expect(page.locator("[data-id='archspring-waterpath']")).toHaveClass(/is-connected/);
	await expect(page.locator(".map-route.kind-sea.is-active")).toHaveAttribute(
		"data-to",
		"old-eden"
	);
	await page.getByRole("button", { name: "Core map" }).click();
	await expect(page.locator(".map-node")).toHaveCount(7);
	await expect(page.locator(".map-route")).toHaveCount(0);
	await page.locator("[data-id='lawless-zone']").click();
	await expect(page.locator(".readout")).toContainText("City + in-game region");
});

test("New Federation filtering and landmark search restore hidden 4.x results", async ({
	page,
}) => {
	await page.locator("[data-territory='new-federation']").click();
	await expect(page.locator(".map-node")).toHaveCount(14);
	await expect(page.locator("[data-id='buffalo-rock']")).toBeVisible();
	await page.locator("[data-territory='huanglong']").click();
	await page.locator("[data-era='4x']").click();
	await page.locator("[data-type='area']").click();
	await page.getByRole("button", { name: "Core map" }).click();
	await page.getByRole("searchbox").fill("Mt. Archspring");
	await page.locator(".search-result").first().click();
	await expect(page.locator(".breadcrumb button")).toHaveText([
		"Solaris-3",
		"New Federation",
		"Sierra Buffalo",
		"South Sierra Buffalo",
		"Mount Archspring",
	]);
	await expect(page.locator("[data-id='mount-archspring']")).toHaveAttribute(
		"aria-pressed",
		"true"
	);
	for (const selector of [
		"[data-era='4x']",
		"[data-type='area']",
		"[data-territory='all']",
		"[data-view='explorer']",
	]) {
		await expect(page.locator(selector)).toHaveAttribute("aria-pressed", "true");
	}
});

test("mobile search saves a new settlement alongside pre-4.0 marks", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.evaluate(() =>
		localStorage.setItem(
			"solaris3-atlas-state-v1",
			JSON.stringify({
				visited: ["xuanyuan-domain"],
				wishlist: ["jinzhou"],
				storyLevel: 1,
			})
		)
	);
	await page.reload();
	await page.locator("[data-territory='new-federation']").click();
	await page.getByRole("searchbox").click();
	await page.getByRole("searchbox").fill("Buffalo Rock");
	await page.locator(".search-result").first().click();
	await expect(page.locator("#detailPanel")).toHaveClass(/open/);
	await expect(page.locator("#detailContent h2")).toHaveText("Buffalo Rock");
	await page.getByRole("button", { name: "Visited" }).click();
	await page.reload();
	await expect(page.locator("#progressCount")).toHaveText("2 / 96");
	await expect(page.locator("#wishlistCount")).toHaveText("1");
	await expect(page.locator("[data-id='buffalo-rock'] .visited")).toHaveCount(1);
	await expect(page.locator("[data-id='xuanyuan-domain'] .visited")).toHaveCount(1);
	await expect(page.locator("[data-id='jinzhou'] .wishlist")).toHaveCount(1);
});

test("release chips combine and keep at least one era selected", async ({ page }) => {
	await page.getByRole("button", { name: "4.x New Federation" }).click();
	await page.getByRole("button", { name: "2.x Rinascita" }).click();
	await page.getByRole("button", { name: "3.x Roya" }).click();
	await expect(page.locator(".map-node[data-id='jinzhou']")).toBeVisible();
	await expect(page.locator(".map-node[data-id='ragunna-city']")).toHaveCount(0);

	// The last pressed chip cannot be switched off, so the map is never empty.
	const legacy = page.getByRole("button", { name: "1.x Huanglong" });
	await legacy.click();
	await expect(legacy).toHaveAttribute("aria-pressed", "true");
	await expect(page.locator(".map-node[data-id='jinzhou']")).toBeVisible();

	await page.getByRole("button", { name: "3.x Roya" }).click();
	await expect(page.locator(".map-node[data-id='jinzhou']")).toBeVisible();
	await expect(page.locator(".map-node[data-id='ragunna-city']")).toHaveCount(0);
	await expect(page.locator(".map-node[data-id='startorch-academy']")).toBeVisible();
});

test("story context is gated behind an intentional warning", async ({ page }) => {
	await page.locator(".map-node[data-id='chronorift']").click();
	await expect(page.locator("#detailContent")).toContainText("Hidden in spoiler-safe mode");
	await page.getByRole("button", { name: /Optional story layer/ }).click();
	await expect(page.getByRole("dialog", { name: "Reveal story context?" })).toBeVisible();
	await page.getByRole("button", { name: "Reveal context" }).click();
	await expect(page.locator("#detailContent")).toContainText("repeating Lament and time loop");
});

test("visited state persists in localStorage", async ({ page }) => {
	await page.locator(".map-node[data-id='jinzhou']").click();
	await page.getByRole("button", { name: "Visited" }).click();
	await expect(page.getByRole("button", { name: "Visited" })).toHaveAttribute(
		"aria-pressed",
		"true"
	);
	await page.reload();
	await page.locator(".map-node[data-id='jinzhou']").click();
	await expect(page.getByRole("button", { name: "Visited" })).toHaveAttribute(
		"aria-pressed",
		"true"
	);
	await expect(page.locator("#progressCount")).toHaveText(/^[1-9]\d* \//);
});

test("map supports zoom controls", async ({ page }) => {
	const map = page.locator("#atlasMap");
	const before = await map.getAttribute("viewBox");
	await page.getByRole("button", { name: "Zoom in" }).click();
	const after = await map.getAttribute("viewBox");
	expect(after).not.toBe(before);
});

test("mobile selection opens and closes the detail sheet", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const search = page.getByRole("searchbox", { name: "Search atlas" });
	await search.fill("Carlotta");
	await page.locator(".search-result").first().click();
	await expect(page.locator("#detailPanel")).toHaveClass(/open/);
	await expect(page.getByRole("button", { name: "Close details" })).toBeVisible();
	await page.getByRole("button", { name: "Close details" }).click();
	await expect(page.locator("#detailPanel")).not.toHaveClass(/open/);
});

test("mobile search keeps every match above the control rail and reachable", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.getByRole("searchbox").fill("Rinascita");
	const results = page.locator("#searchResults");
	const rail = await page.locator(".control-rail").boundingBox();
	const box = await results.boundingBox();
	expect(box.y + box.height).toBeLessThanOrEqual(rail.y);
	const last = results.locator(".search-result").last();
	const name = await last.locator("strong").textContent();
	await last.click();
	await expect(page.locator("#detailContent h2")).toHaveText(name);
	await expect(page.getByRole("button", { name: "Close details" })).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(page.locator("#detailPanel")).not.toHaveClass(/open/);
	await expect(page.getByRole("searchbox")).toBeFocused();
});

test("invalid saved collections cannot break startup or reveal spoilers", async ({ page }) => {
	const errors = [];
	page.on("pageerror", (error) => errors.push(error.message));
	await page.evaluate(() =>
		localStorage.setItem(
			"solaris3-atlas-state-v1",
			JSON.stringify({
				visited: 12,
				wishlist: {},
				storyLevel: 99,
			})
		)
	);
	await page.reload();
	await expect(page.locator(".map-node[data-id='jinzhou']")).toBeVisible();
	await expect(page.locator("#storyState")).toHaveText("Safe");
	expect(errors).toEqual([]);
});

test("search reveals a territory hidden by another territory filter", async ({ page }) => {
	await page.locator("[data-territory='huanglong']").click();
	await page.getByRole("searchbox").fill("Rinascita");
	await page.locator(".search-result").first().click();
	await expect(page.locator("#detailContent h2")).toHaveText("Rinascita");
	await expect(page.locator(".map-node[data-id='ragunna-city']")).toBeVisible();
	await expect(page.locator(".map-node[data-id='ragunna-city']")).not.toHaveClass(/is-dim/);
});

test("filtering out a selected node clears its stale details and highlights", async ({ page }) => {
	await page.locator(".map-node[data-id='jinzhou']").click();
	await page.getByRole("button", { name: "1.x Huanglong" }).click();
	await expect(page.locator("#detailContent h2")).toHaveText("Solaris-3");
	await expect(page.locator(".map-node.is-dim")).toHaveCount(0);
	await expect(page.locator("#mapTooltip")).not.toHaveClass(/visible/);
});

test("dismissed search cannot select an invisible result with Enter", async ({ page }) => {
	const search = page.getByRole("searchbox");
	await search.fill("Ragunna");
	await search.press("ArrowDown");
	await search.press("Escape");
	await search.press("Enter");
	await expect(page.locator("#detailContent h2")).toHaveText("Solaris-3");
});

test("wheel zoom preserves the world point under the pointer despite SVG margins", async ({
	page,
}) => {
	const anchor = await page.locator(".map-node[data-id='jinzhou']").boundingBox();
	// Wheel events expose integer client coordinates in Chromium.
	const point = {
		x: Math.round(anchor.x + anchor.width / 2),
		y: Math.round(anchor.y + anchor.height / 2),
	};
	const worldAt = () =>
		page.locator("#atlasMap").evaluate((svg, p) => {
			const world = new DOMPoint(p.x, p.y).matrixTransform(svg.getScreenCTM().inverse());
			return { x: world.x, y: world.y };
		}, point);
	const before = await worldAt();
	const viewBefore = await page.locator("#atlasMap").getAttribute("viewBox");
	await page.mouse.move(point.x, point.y);
	await page.mouse.wheel(0, -100);
	await expect(page.locator("#atlasMap")).not.toHaveAttribute("viewBox", viewBefore);
	const after = await worldAt();
	expect(after.x).toBeCloseTo(before.x, 3);
	expect(after.y).toBeCloseTo(before.y, 3);
});

test("panning follows pointer distance at the actual SVG scale", async ({ page }) => {
	await page.getByRole("button", { name: "Zoom in" }).click();
	const map = page.locator("#atlasMap");
	const rect = await map.boundingBox();
	const node = page.locator(".map-node[data-id='jinzhou']");
	const before = await node.boundingBox();
	await page.mouse.move(rect.x + 20, rect.y + 30);
	await page.mouse.down();
	await page.mouse.move(rect.x + 20, rect.y + 60);
	await page.mouse.up();
	const after = await node.boundingBox();
	expect(after.y - before.y).toBeCloseTo(30, 1);
});

test("clicking empty map clears the selection in place, but panning keeps it", async ({ page }) => {
	await page.locator(".map-node[data-id='jinzhou']").click();
	const map = page.locator("#atlasMap");
	const rect = await map.boundingBox();
	await page.mouse.move(rect.x + 20, rect.y + 30);
	await page.mouse.down();
	await page.mouse.move(rect.x + 20, rect.y + 60);
	await page.mouse.up();
	await expect(page.locator("#detailContent h2")).toHaveText("Jinzhou");

	const view = await map.getAttribute("viewBox");
	await page.mouse.click(rect.x + 20, rect.y + 30);
	await expect(page.locator("#detailContent h2")).toHaveText("Solaris-3");
	await expect(page.locator(".map-node.is-selected")).toHaveCount(0);
	await expect(page.locator(".map-node.is-dim")).toHaveCount(0);
	expect(await map.getAttribute("viewBox")).toBe(view);
});

test("tapping empty map on a narrow screen clears the selection and closes the sheet", async ({
	page,
}) => {
	await page.setViewportSize({ width: 900, height: 800 });
	await page.locator(".map-node[data-id='jinzhou']").click();
	await expect(page.locator("#detailPanel")).toHaveClass(/open/);
	const rect = await page.locator("#atlasMap").boundingBox();
	await page.mouse.click(rect.x + 20, rect.y + 30);
	await expect(page.locator("#detailPanel")).not.toHaveClass(/open/);
	await expect(page.locator("#detailContent h2")).toHaveText("Solaris-3");
});

test("zoom limits preserve the viewBox aspect ratio", async ({ page }) => {
	const ratio = () =>
		page
			.locator("#atlasMap")
			.evaluate((svg) => svg.viewBox.baseVal.width / svg.viewBox.baseVal.height);
	const before = await ratio();
	for (let i = 0; i < 20; i++) await page.getByRole("button", { name: "Zoom in" }).click();
	expect(await ratio()).toBeCloseTo(before, 5);
	for (let i = 0; i < 30; i++) await page.getByRole("button", { name: "Zoom out" }).click();
	expect(await ratio()).toBeCloseTo(before, 5);
});

test("explorer nodes do not overlap and hierarchy and route references are sound", async ({
	page,
}) => {
	const issues = await page.evaluate(() => {
		const issues = [];
		const ids = new Set(LOCATIONS.map((location) => location.id));
		if (ids.size !== LOCATIONS.length) issues.push("duplicate ids");
		if (SOURCE_BY_ID.size !== SOURCES.length) issues.push("duplicate source ids");
		for (const location of LOCATIONS) {
			if (getAncestors(location)[0].id !== "solaris3") issues.push("orphan/cycle: " + location.id);
			if (location.parentId && !ids.has(location.parentId))
				issues.push("missing parent: " + location.id);
			if (!location.sourceIds.length || location.sourceIds.some((id) => !SOURCE_BY_ID.has(id)))
				issues.push("missing source: " + location.id);
		}
		for (const route of ROUTES) {
			if (!ids.has(route.from) || !ids.has(route.to)) issues.push("missing route endpoint");
			if (!route.sourceIds?.length || route.sourceIds.some((id) => !SOURCE_BY_ID.has(id)))
				issues.push("unsourced route: " + route.from + " -> " + route.to);
		}
		const nodes = LOCATIONS.filter((location) => location.render === "node");
		for (const node of nodes) {
			const frame = CLUSTERS.find((cluster) => cluster.id === node.territory);
			const { w, h } = nodeDimensions(node);
			if (
				!frame ||
				node.x - w / 2 < frame.x ||
				node.x + w / 2 > frame.x + frame.w ||
				node.y - h / 2 < frame.y ||
				node.y + h / 2 > frame.y + frame.h
			)
				issues.push("outside territory: " + node.id);
		}
		nodes.forEach((a, i) =>
			nodes.slice(i + 1).forEach((b) => {
				const da = nodeDimensions(a),
					db = nodeDimensions(b);
				if (Math.abs(a.x - b.x) < (da.w + db.w) / 2 && Math.abs(a.y - b.y) < (da.h + db.h) / 2)
					issues.push("overlap: " + a.id + "/" + b.id);
			})
		);
		return issues;
	});
	expect(issues).toEqual([]);
});

test("map layer captions stay legible behind the location plates", async ({ page }) => {
	await page.getByRole("button", { name: "Explorer" }).click();
	const collisions = await page.evaluate(() => {
		const collisions = [];
		document.querySelectorAll(".subcluster").forEach((group) => {
			const caption = group.querySelector("text");
			const box = caption.getBBox();
			LOCATIONS.filter(
				(location) => location.render === "node" && locationVisible(location)
			).forEach((location) => {
				const size = nodeDimensions(location);
				const plate = {
					x: location.x - size.w / 2,
					y: location.y - size.h / 2,
					w: size.w,
					h: size.h,
				};
				if (
					plate.x < box.x + box.width &&
					plate.x + plate.w > box.x &&
					plate.y < box.y + box.height &&
					plate.y + plate.h > box.y
				) {
					collisions.push(caption.textContent + " / " + location.id);
				}
			});
		});
		return collisions;
	});
	expect(collisions).toEqual([]);
});

test("type captions stay inside their plates for every location type", async ({ page }) => {
	await page.getByRole("button", { name: "Explorer" }).click();
	const tight = await page.evaluate(() => {
		const tight = [];
		document.querySelectorAll(".map-node").forEach((node) => {
			const caption = node.querySelector(".node-type");
			const plate = node.querySelector(".node-body");
			const padding = (plate.getBBox().width - caption.getBBox().width) / 2;
			if (padding < 8) {
				tight.push(node.dataset.id + " / " + caption.textContent + " / " + padding.toFixed(1));
			}
		});
		return tight;
	});
	expect(tight).toEqual([]);

	// Types the current data never plots as a node, plus an unknown key, still
	// have to size a plate wide enough for their caption.
	const overflowing = await page.evaluate(() => {
		const charWidth = 4.73;
		return Object.keys(TYPE_LABELS)
			.concat("unknown-type-key")
			.filter((type) => {
				const probe = { name: "Ab", type };
				return nodeDimensions(probe).w < plateTypeLabel(probe).length * charWidth;
			});
	});
	expect(overflowing).toEqual([]);
});

test("search reveals a nested place hidden by combined filters and supports keyboard selection", async ({
	page,
}) => {
	await page.locator("[data-territory='rinascita']").click();
	await page.locator("[data-era='3x']").click();
	await page.locator("[data-type='settlement']").click();
	const search = page.getByRole("searchbox");
	await search.fill("Qichi Village");
	await search.press("ArrowDown");
	await expect(search).toHaveAttribute("aria-activedescendant", "search-option-0");
	await search.press("Enter");
	const node = page.locator(".map-node[data-id='qichi-village']");
	await expect(node).toBeVisible();
	await expect(page.locator(".breadcrumb")).toContainText("Central Plains");
	await expect(node).toHaveAttribute("aria-pressed", "true");
	// Space on the selected plate toggles it off, and again back on.
	await node.focus();
	await node.press("Space");
	await expect(node).toHaveAttribute("aria-pressed", "false");
	await node.press("Space");
	await expect(node).toHaveAttribute("aria-pressed", "true");
});

test("story warning can be cancelled and revealed notes can be hidden again", async ({ page }) => {
	await page.locator(".map-node[data-id='chronorift']").click();
	const control = page.getByRole("button", { name: /Optional story layer/ });
	await control.click();
	await page.getByRole("button", { name: "Keep it safe" }).click();
	await expect(page.locator("#detailContent")).not.toContainText("repeating Lament and time loop");
	await control.click();
	await page.getByRole("button", { name: "Reveal context" }).click();
	await expect(page.locator("#detailContent")).toContainText("repeating Lament and time loop");
	await control.click();
	await expect(page.locator("#detailContent")).not.toContainText("repeating Lament and time loop");
	await page.reload();
	await expect(page.locator("#storyState")).toHaveText("Safe");
});

test("wishlist and visited marks are mutually exclusive and persist", async ({ page }) => {
	await page.locator(".map-node[data-id='jinzhou']").click();
	await page.getByRole("button", { name: "Visited" }).click();
	await page.getByRole("button", { name: "Want to explore" }).click();
	await expect(page.getByRole("button", { name: "Visited" })).toHaveAttribute(
		"aria-pressed",
		"false"
	);
	await expect(page.locator("#wishlistCount")).toHaveText("1");
	await page.reload();
	await page.locator(".map-node[data-id='jinzhou']").click();
	await expect(page.getByRole("button", { name: "Want to explore" })).toHaveAttribute(
		"aria-pressed",
		"true"
	);
	await expect(page.locator("#progressCount")).toHaveText(/^0 \//);
});

test("touch search can reach a place and dismiss its detail sheet", async ({ browser }) => {
	const context = await browser.newContext({
		viewport: { width: 390, height: 844 },
		isMobile: true,
		hasTouch: true,
		reducedMotion: "reduce",
	});
	const page = await context.newPage();
	await page.goto(atlasUrl);
	await page.getByRole("searchbox").fill("Hongzhen");
	await page.locator(".search-result").first().tap();
	await expect(page.locator("#detailContent h2")).toHaveText("Hongzhen");
	await page.getByRole("button", { name: "Want to explore" }).tap();
	await page.getByRole("button", { name: "Close details" }).tap();
	await expect(page.locator("#detailPanel")).not.toHaveClass(/open/);
	await context.close();
});
