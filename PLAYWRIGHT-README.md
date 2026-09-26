# Playwright: Direct Tests and Codex MCP

The atlas is a self-contained HTML file with no runtime dependencies or build step. This repository includes a direct Playwright test runner; the globally configured Playwright MCP is a separate option for interactive browser work.

## Run the automated tests

```sh
npm ci
npx playwright install chromium
npm test
```

The runner opens `index.html` using `file://`; no server is required. Use `npm run test:headed` to watch. Settings are in `playwright.config.js`, checks are in `tests/atlas.spec.js`, and generated reports are ignored by Git. Restoring this runner does not change the global MCP configuration below.

## Use Playwright interactively through Codex MCP

The global MCP server is named `playwright`. It uses `npx` to run the official `@playwright/mcp` package, so it does not add an MCP dependency to any project.

### Current configuration

The Codex-wide server entry is in `~/.codex/config.toml`:

```toml
[mcp_servers.playwright]
command = "npx"
args = ["-y", "@playwright/mcp@latest", "--config", "/Users/admin/.codex/playwright-mcp.json"]
startup_timeout_sec = 30
required = true
default_tools_approval_mode = "approve"
```

The referenced MCP configuration is `/Users/admin/.codex/playwright-mcp.json`:

```json
{
	"browser": {
		"browserName": "chromium",
		"isolated": true
	},
	"outputDir": "/tmp/playwright-mcp"
}
```

What these settings mean:

- `browserName: "chromium"` uses Playwright's bundled Chromium, not a personal Chrome profile.
- `isolated: true` keeps cookies, local storage, and browser profile data in memory; closing the browser discards them.
- `/tmp/playwright-mcp` receives automatically named screenshots and snapshots. It is outside the repository and may be cleared by the operating system.
- `required = true` makes Codex wait for this server during startup, avoiding the optional-MCP startup race that can otherwise leave browser tools unavailable in a new session.
- `default_tools_approval_mode = "approve"` allows MCP browser actions without a separate approval prompt. Treat every browser action—including typing, form submission, uploads, and JavaScript evaluation—as deliberate.

### Start using it

Start a **new** local Codex CLI, desktop-app, or IDE session after changing the configuration. The local clients share the same Codex host configuration, but an already-running session does not acquire newly configured MCP tools.

Use `/mcp` in the Codex TUI or run this in a terminal to confirm that the server is enabled:

```sh
codex mcp list
```

Then ask Codex for browser work explicitly, for example:

```text
Use the Playwright MCP to open the local atlas, select Jinzhou, and verify its breadcrumb and direct connections.
```

Useful core tools include navigation, accessibility snapshots, clicks, typing, screenshots, console/network inspection, and browser close. Close the browser when a task is complete to discard its isolated session.

### Reinstall the global MCP from scratch

These are the installation steps used on this Mac. They are user-level changes, not repository changes.

1. Download the Playwright Chromium revision that matches the MCP package:

   ```sh
   npx --yes @playwright/mcp@latest install-browser chromium
   ```

   The package is cached by npm and the browser binary is stored in Playwright's macOS cache (`~/Library/Caches/ms-playwright`). Neither goes in the project `node_modules` directory.

2. Create the artifact directory:

   ```sh
   mkdir -p /tmp/playwright-mcp
   ```

3. Register the STDIO server with Codex:

   ```sh
   codex mcp add playwright -- npx -y @playwright/mcp@latest --config /Users/admin/.codex/playwright-mcp.json
   ```

4. Add the `playwright` TOML entry shown above to `~/.codex/config.toml`, and create `/Users/admin/.codex/playwright-mcp.json` with the JSON shown above. On another account, replace `/Users/admin` with that account's home directory.

5. Start a new Codex session and verify it:

   ```sh
   codex mcp list
   ```

At the initial setup, `@playwright/mcp@latest` resolved to version `0.0.81` and installed Chromium revision `1244`. Future `@latest` updates can require the browser-install command again.

### Validate the MCP without modifying the project

This runs a fresh, read-only Codex session that uses only the MCP browser tools:

```sh
codex exec --ephemeral --sandbox read-only 'Use the MCP server named playwright and only its browser tools. Navigate to https://example.com, take one screenshot, then close the browser. Do not use shell tools, access files, or make any changes. Reply with one concise validation sentence.'
```

The setup was validated successfully with navigation, text inspection, screenshot capture, and browser close against `https://example.com`.

## Troubleshooting

### `Chrome is not installed`

The MCP CLI's browser-channel option can default to system Chrome. Do not replace the JSON configuration with `--browser chrome`; keep `browserName: "chromium"` in `/Users/admin/.codex/playwright-mcp.json`, then install the bundled browser again:

```sh
npx --yes @playwright/mcp@latest install-browser chromium
```

### Browser tools are missing in a new Codex session

Confirm the server is listed and enabled:

```sh
codex mcp list
```

Check that `required = true` and `startup_timeout_sec = 30` remain in the Playwright MCP entry, then restart the local Codex client or begin a new session.

### The MCP needs a newer browser revision

When `@playwright/mcp@latest` updates, it may expect a new browser build. Refresh the matching cached browser with:

```sh
npx --yes @playwright/mcp@latest install-browser chromium
```

### Browser artifacts are not in the repository

This is intentional. Automatically named MCP screenshots and snapshots go to `/tmp/playwright-mcp`. The local test runner's reports go to ignored project directories instead.

## References

- [OpenAI: Configure MCP servers for Codex](https://developers.openai.com/codex/mcp)
- [Microsoft Playwright MCP](https://github.com/microsoft/playwright-mcp)
