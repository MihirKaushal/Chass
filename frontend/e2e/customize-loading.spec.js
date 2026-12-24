import { test, expect } from "@playwright/test";

test("customizer renders and edits before a sleeping server responds", async ({ page }, testInfo) => {
  let catalogRequests = 0;
  await page.route("**/game/catalog", (route) => { catalogRequests += 1; return route.abort(); });
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  await page.route("**/game/validate", async (route) => {
    await held;
    await route.abort().catch(() => {});
  });
  try {
    const start = Date.now();
    await page.goto("/customize");
    await expect(page.locator(".studio-board")).toBeVisible();
    await expect(page.locator(".skeleton-customize-body")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Start local game", exact: true })).toBeDisabled();
    await page.getByLabel("Rows", { exact: true }).fill("10");
    await expect(page.locator(".studio-square")).toHaveCount(80);
    await page.getByText("Enable Special Abilities", { exact: true }).click();
    await expect(page.getByLabel("Enable Special Abilities", { exact: false })).toBeChecked();
    await expect(page.getByText("Necromancy", { exact: true }).first()).toBeVisible();
    expect(catalogRequests).toBe(0);
    await testInfo.attach("customizer-before-server-response", {
      body: JSON.stringify({ editable_ms: Date.now() - start, catalog_requests: catalogRequests }),
      contentType: "application/json",
    });
  } finally { release(); }
});

test("failed validation can retry without losing edits or bypassing checks", async ({ page }) => {
  await page.route("**/game/validate", (route) => route.abort());
  await page.goto("/customize");
  await page.getByLabel("Rows", { exact: true }).fill("10");
  await expect(page.getByText("Server Unavailable", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start local game", exact: true })).toBeDisabled();
  await page.unroute("**/game/validate");
  await page.getByRole("button", { name: "Retry check" }).click();
  await expect(page.getByRole("button", { name: "Start local game", exact: true })).toBeEnabled();
  await expect(page.getByLabel("Rows", { exact: true })).toHaveValue("10");
  await page.getByRole("button", { name: "Start local game", exact: true }).click();
  await expect(page).toHaveURL(/\/game\//);
  await expect(page.locator(".board-grid [data-row]")).toHaveCount(80);
});

test("a stalled validation times out without blocking the editor", async ({ page }) => {
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  await page.route("**/game/validate", async (route) => {
    await held;
    await route.abort().catch(() => {});
  });
  try {
    await page.clock.install();
    const started = page.waitForRequest("**/game/validate");
    await page.goto("/customize");
    await page.clock.fastForward(300);
    await started;
    await page.clock.fastForward(66000);
    await expect(page.getByText("Server Unavailable", { exact: true })).toBeVisible();
    await expect(page.getByText("The game server is taking longer than expected. Please retry the check.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Start local game", exact: true })).toBeDisabled();
    await page.getByLabel("Rows", { exact: true }).fill("10");
    await expect(page.locator(".studio-square")).toHaveCount(80);
    await expect(page.getByText("Checking Setup", { exact: true })).toBeVisible();
  } finally { release(); }
});

test("customizer restores edits across the Rulebook and imports settings under StrictMode", async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("test-import-seeded")) {
      sessionStorage.setItem("test-import-seeded", "true");
      sessionStorage.setItem("chass-customize-draft", JSON.stringify({ boardRows: 10, boardCols: 12, configuration: {} }));
    }
  });
  await page.goto("/customize");
  await expect(page.locator(".studio-square")).toHaveCount(120);
  await page.getByLabel("Rows", { exact: true }).fill("12");
  await page.getByRole("link", { name: "Open rulebook", exact: true }).click();
  await expect(page).toHaveURL(/\/rulebook/);
  await page.getByRole("navigation", { name: "Chass sections" }).getByRole("link", { name: "Customize", exact: true }).click();
  await expect(page.getByLabel("Rows", { exact: true })).toHaveValue("12");
  await expect(page.locator(".studio-square")).toHaveCount(144);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("starting a game on a sleeping server explains the wait, then opens the board", async ({ page }) => {
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  await page.route("**/game/create", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Start local game", exact: true }).click();
  const notice = page.locator(".skeleton-slow-notice");
  await expect(notice).toBeHidden();
  await expect(notice).toContainText("Waking up the game server", { timeout: 6000 });
  release();
  await expect(page).toHaveURL(/\/game\//);
  await expect(page.locator(".board-grid")).toBeVisible();
});

test("a timed game with an increment adds time to the mover's clock", async ({ page }) => {
  await page.goto("/customize");
  await page.locator("#customize-victory-timed").click();
  await page.getByLabel("Minutes Per Player").fill("1");
  await page.getByLabel("Seconds Added Per Move").fill("5");
  const start = page.getByRole("button", { name: "Start local game", exact: true });
  await expect(start).toBeEnabled();
  await start.click();
  await expect(page).toHaveURL(/\/game\//);
  await expect(page.locator(".play-game-briefing")).toContainText("1 minute per player plus 5 seconds per move");

  await page.locator('.board-grid [data-row="6"][data-col="4"]').click();
  await page.locator('.board-grid [data-row="4"][data-col="4"]').click();
  await expect(page.locator(".active-action-strip")).toContainText("Black to move");
  // White spent a moment and gained five seconds, so the clock reads above one minute.
  await expect(page.locator(".clock-readout span").first()).toContainText(/1:0[2-5]/);
});
