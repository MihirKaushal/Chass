import { test, expect } from "@playwright/test";

test("room actions share a hierarchy and customizer navigation remains keyboard accessible", async ({ page }, testInfo) => {
  await page.goto("/");
  const cards = page.locator(".mode-choice-card");
  await expect(cards).toHaveCount(2);
  expect(await cards.nth(0).evaluate((el) => getComputedStyle(el).backgroundColor))
    .toBe(await cards.nth(1).evaluate((el) => getComputedStyle(el).backgroundColor));
  for (const label of ["Start local game", "Create online game"]) {
    await expect(page.getByRole("button", { name: label, exact: true })).toHaveClass(/ui-button--primary/);
  }
  for (const label of ["Play against a bot", "Enter invite code"]) {
    await expect(page.getByRole("button", { name: label, exact: true })).toHaveClass(/ui-button--secondary/);
  }
  await page.goto("/customize");
  const search = page.getByRole("combobox", { name: "Search customize sections and settings" });
  await search.fill("Catapult");
  await search.press("ArrowDown");
  await expect(search).toHaveAttribute("aria-activedescendant", /customize-jump-result-/);
  const result = page.locator(".customize-jump-options a.keyboard-active");
  await expect(result).toBeVisible();
  await expect(result).toHaveCSS("color", "rgb(26, 54, 93)");
  await testInfo.attach("customize-navigation", {
    body: await page.screenshot({ animations: "disabled" }), contentType: "image/png",
  });
  await search.press("Enter");
  await expect(page.locator(".customize-search-highlight")).toBeVisible();
  // Disabled piece cards hide their settings until the piece is turned on.
  const catapult = page.locator("#customize-piece-catapult");
  await expect(catapult.locator(".piece-config-hint")).toBeVisible();
  await expect(catapult.locator(".tuning-fieldset")).toHaveCount(0);
  await catapult.getByRole("checkbox", { name: "Enable Catapult" }).check();
  await expect(catapult.locator(".tuning-fieldset")).toHaveCSS("border-left-width", "0px");
  await expect(catapult.locator(".piece-config-hint")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Play against a bot", exact: true })).toHaveClass(/ui-button--secondary/);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
});

test("reset section appears only for a changed section and returns focus to its heading", async ({ page }) => {
  await page.goto("/customize");
  const section = page.locator("#studio-board-size");
  if (!(await section.evaluate((element) => element.open))) await section.locator("> summary").click();
  const reset = section.getByRole("button", { name: "Reset section" });
  await expect(section.getByRole("button", { name: "10x10" })).toBeVisible();
  await expect(reset).toHaveCount(0);
  await section.getByRole("button", { name: "10x10" }).click();
  await expect(reset).toBeVisible();
  await reset.click();
  await expect(reset).toHaveCount(0);
  await expect(section.getByRole("button", { name: "8x8" })).toHaveClass(/active/);
  await expect(section.locator("> summary")).toBeFocused();
});

test.describe("with motion allowed", () => {
  test.use({ reducedMotion: "no-preference" });

  test("the section indicator slides to the new page and settles under its link", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Chass sections" });
    await nav.getByRole("link", { name: "Rulebook" }).click();
    await expect(page).toHaveURL(/\/rulebook$/);
    await expect(page.getByRole("heading", { level: 1, name: "The Chass Rulebook" })).toBeVisible();
    const current = nav.locator('[aria-current="page"]');
    await expect(current).toHaveText("Rulebook");
    await expect(current).toHaveCSS("color", "rgb(255, 255, 255)");
    await expect.poll(async () => {
      const [indicator, link] = await Promise.all([
        nav.locator(".site-nav-indicator").boundingBox(),
        current.boundingBox(),
      ]);
      return Math.abs(indicator.x - link.x) + Math.abs(indicator.width - link.width);
    }).toBeLessThan(1);
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(nav.locator('[aria-current="page"]')).toHaveText("Home");
  });
});

test("the Home logo never covers the section links or the title", async ({ page }) => {
  for (const width of [320, 390, 640, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    const overlaps = await page.evaluate(() => {
      const mark = document.querySelector(".landing-brand-mark").getBoundingClientRect();
      const hit = (box) => box.left < mark.right && mark.left < box.right && box.top < mark.bottom && mark.top < box.bottom;
      const textBoxes = (element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return [...range.getClientRects()];
      };
      return [
        ...document.querySelectorAll(".landing-mode-nav > [data-nav-section], .landing-copy h1"),
      ].filter((element) => textBoxes(element).some(hit) || (element.matches("a, span") && hit(element.getBoundingClientRect())))
        .map((element) => element.textContent);
    });
    expect(overlaps, `width ${width}`).toEqual([]);
  }
});
