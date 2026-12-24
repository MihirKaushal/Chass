import { test, expect } from "@playwright/test";

test("scanner reference sits last, starts collapsed, and opens from its section link", async ({ page }) => {
  await page.goto("/rulebook");
  await expect.poll(() => page.locator(".rulebook-reference > details.rulebook-section").evaluateAll(
    (sections) => sections.map((section) => section.id).filter(Boolean)
  )).toEqual([
    "rulebook-pieces", "rulebook-victory", "rulebook-abilities", "rulebook-custom-rules",
    "rulebook-gambit", "rulebook-match-analysis", "rulebook-bots", "rulebook-scanner",
  ]);
  const scanner = page.locator("#rulebook-scanner");
  await expect(scanner).not.toHaveAttribute("open");
  await expect(page.locator("#rulebook-pieces")).toHaveAttribute("open", "");
  await page.getByRole("navigation", { name: "Rulebook sections" }).getByRole("link", { name: "Board Scanner" }).click();
  await expect(scanner).toHaveAttribute("open", "");
  const cards = page.locator(".scanner-reference-grid > article");
  await expect(cards).toHaveCount(4);
  await expect(cards.locator(".scanner-reference-step")).toHaveText(["Step 1", "Step 2", "Step 3", "Step 4"]);
  const bounds = await cards.evaluateAll((items) => items.map((item) => {
    const { x, y } = item.getBoundingClientRect();
    return { x, y };
  }));
  if (page.viewportSize().width > 640) {
    expect(bounds[0].y).toBe(bounds[1].y);
    expect(bounds[2].y).toBe(bounds[3].y);
    expect(bounds[2].y).toBeGreaterThan(bounds[0].y);
    expect(bounds[0].x).toBe(bounds[2].x);
  } else {
    expect(new Set(bounds.map((item) => item.x)).size).toBe(1);
  }
  const panel = page.locator(".scanner-performance");
  await expect(panel).not.toHaveAttribute("open");
  const toggle = panel.locator(":scope > summary");
  await toggle.click();
  await expect(panel).toHaveAttribute("open", "");
  await expect(panel.getByText("Finding is not the same as identifying.", { exact: true })).toBeVisible();
  await expect(panel.locator(".scanner-benchmark-chart > li")).toHaveCount(4);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await toggle.click();
  await expect(panel).not.toHaveAttribute("open");
});

test("a shared link to the scanner section opens it on arrival", async ({ page }) => {
  await page.goto("/rulebook#rulebook-scanner");
  await expect(page.locator("#rulebook-scanner")).toHaveAttribute("open", "");
  await expect(page.locator(".scanner-performance")).not.toHaveAttribute("open");
});

test("rulebook section links pin once the hero scrolls away and track the section in view", async ({ page }) => {
  await page.goto("/rulebook");
  const bar = page.getByRole("navigation", { name: "Jump to section" });
  await expect(page.locator(".rulebook-section-bar")).toHaveAttribute("data-pinned", "false");
  await expect(bar).toBeHidden();
  await page.locator("#rulebook-abilities").scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 200));
  await expect(bar).toBeVisible();
  await expect(bar.locator("[aria-current]")).not.toHaveText("Pieces");
  await bar.getByRole("link", { name: "Chess Bots" }).click();
  await expect(bar.locator("[aria-current]")).toHaveText("Chess Bots");
  const headingTop = await page.locator("#rulebook-bots h2").evaluate((heading) => heading.getBoundingClientRect().top);
  const barBottom = await bar.evaluate((element) => element.getBoundingClientRect().bottom);
  expect(headingTop).toBeGreaterThan(barBottom);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(bar).toBeHidden();
});

test("page headings share a clear hierarchy without redundant labels", async ({ page }, testInfo) => {
  let titleSize;
  for (const [path, title] of [["/", "Chass!"], ["/customize", "Game Customizer"], ["/scanner", "AI Board Scanner"], ["/rulebook", "The Chass Rulebook"]]) {
    await page.goto(path);
    const heading = page.getByRole("heading", { level: 1, name: title, exact: true });
    await expect(heading).toBeVisible();
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator(".page-heading-description")).toBeVisible();
    if (path === "/") {
      const tagline = page.locator(".page-heading-tagline");
      await expect(tagline).toHaveText("Build the rules. Play the board.");
      expect((await tagline.boundingBox()).y).toBeGreaterThan((await heading.boundingBox()).y);
      await expect(page.getByText("Classic chess when you want it.", { exact: false })).toHaveCount(0);
    } else {
      const size = await heading.evaluate((element) => getComputedStyle(element).fontSize);
      titleSize ??= size;
      expect(size).toBe(titleSize);
    }
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await testInfo.attach(`header-${path.slice(1) || "home"}`, {
      body: await page.screenshot({ animations: "disabled" }), contentType: "image/png",
    });
  }
});
