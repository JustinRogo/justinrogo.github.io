import { test, expect } from "@playwright/test";

const scrollToEnd = page => page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
const section = (page, id) => page.locator(`[data-view="${id}"]`);
const nav = page => page.getByRole("navigation", { name: "Primary navigation" });
const shown = page => page.locator("main > [data-view]:not([hidden])");

test.beforeEach(async ({ page }) => {
  await page.route("https://**/*", route => route.abort());
  await page.addInitScript(() => localStorage.setItem("jr-v2-assembly-seen", "1"));
});

test("scrolling extends Home through all five sections without moving focus or changing its URL", async ({ page }) => {
  await page.setViewportSize({ width: 1236, height: 893 });
  await page.addInitScript(() => {
    window.seenAboutBuild = false;
    new MutationObserver(records => {
      if (records.some(record => record.target.matches(".about-intro"))) window.seenAboutBuild = true;
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-browse-building"] });
  });
  await page.goto("/#/home");
  const labels = ["Home", "About", "Projects", "Tools", "More"];
  await expect.poll(() => nav(page).getByRole("link").evaluateAll(links => links.map(link => link.getAttribute("aria-label")))).toEqual(labels);
  await expect(shown(page)).toHaveAttribute("data-view", "home");
  await expect(section(page, "more")).toHaveCount(0);
  const focus = nav(page).getByRole("link", { name: "Home" });
  await focus.focus();

  for (const [i, id] of ["about", "projects", "tools", "more"].entries()) {
    await expect(page.getByRole("link", { name: `Continue to ${labels[i + 1]}` })).toBeAttached();
    await scrollToEnd(page);
    await expect(section(page, id)).toBeVisible();
    await expect(shown(page)).toHaveCount(i + 2);
    await expect(focus).toBeFocused();
    if (id === "about") {
      await section(page, "about").getByRole("heading", { level: 1 }).scrollIntoViewIfNeeded();
      await expect.poll(() => page.evaluate(() => window.seenAboutBuild)).toBe(true);
    }
  }
  await scrollToEnd(page);
  await expect(page.locator(".app-footer")).toBeInViewport();
  await expect(nav(page).getByRole("link", { name: "More" })).toHaveAttribute("aria-current", "page");
  await expect(page).toHaveURL(/#\/home$/);
  await expect(shown(page)).toHaveCount(5);

  // Selecting the already-open Home hash is still a real shortcut to the top.
  await focus.click();
  await expect(section(page, "home").getByRole("heading", { level: 1 })).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await expect(shown(page)).toHaveCount(1);
});

test("filters and tool tabs work in sections appended by scrolling", async ({ page }) => {
  await page.goto("/?intro=0#/about");
  await expect(section(page, "home")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Continue to Projects" })).toBeAttached();
  await scrollToEnd(page);
  const projects = section(page, "projects");
  await expect(projects).toBeVisible();
  const search = projects.getByRole("searchbox", { name: "Search projects" });
  await search.fill("comparison");
  await expect(search).toBeFocused();
  await expect(projects.locator(".project-card")).toHaveCount(1);
  await expect(section(page, "about")).toBeVisible();
  await expect(page).toHaveURL(/#\/projects\?q=comparison$/);
  if (!await section(page, "tools").isVisible()) await scrollToEnd(page);
  await expect(section(page, "tools")).toBeVisible();
  const tools = section(page, "tools");
  await tools.getByRole("link", { name: "Book a meeting" }).click();
  await expect(tools.getByRole("heading", { name: "Let’s find a time." })).toBeFocused();
  await expect(page).toHaveURL(/#\/tools\?panel=booking$/);
  await expect(search).toHaveValue("comparison");
  await expect(page.locator("iframe")).toHaveCount(0);

  await page.reload();
  await expect(shown(page)).toHaveAttribute("data-view", "tools");
  await expect(tools.getByRole("heading", { name: "Let’s find a time." })).toBeVisible();
});

test("the end-of-section link stays in place for keyboard activation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await page.goto("/?intro=0#/tools");
  const link = page.getByRole("link", { name: "Continue to More" });
  await link.focus();
  await expect(link).toBeFocused();
  await expect(link).toBeInViewport();
  await expect(section(page, "more")).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/more$/);
  await expect(section(page, "more").getByRole("heading", { level: 1 })).toBeFocused();
  await expect(shown(page)).toHaveAttribute("data-view", "more");
});
