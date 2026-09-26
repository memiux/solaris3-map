const path = require("path");
const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
	testDir: path.join(__dirname, "tests"),
	timeout: 30000,
	fullyParallel: true,
	forbidOnly: true,
	retries: 0,
	reporter: "line",
	use: {
		headless: true,
		viewport: { width: 1440, height: 900 },
		colorScheme: "dark",
	},
	projects: [
		{
			name: "chromium",
			use: { browserName: "chromium" },
		},
	],
});
