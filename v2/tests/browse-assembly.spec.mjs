import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("https://**/*", route => route.abort());
  await page.addInitScript(() => {
    localStorage.setItem("jr-v2-assembly-seen", "1");
    // Record each real section as its reveal starts, even between test assertions.
    window.builds = [];
    new MutationObserver(records => {
      for (const record of records) {
        if (record.oldValue === null) window.builds.push(record.target);
      }
    }).observe(document, {
      subtree: true, attributes: true, attributeOldValue: true,
      attributeFilter: ["data-browse-building"],
    });
  });
});

test("two visible sections build together and their text starts as the panels fade in", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 2000));
  await page.goto("/#/about");
  await expect(page.locator(".about-interests")).toBeVisible();
  await expect(page.locator(".about-intro, .about-interests").and(page.locator('[data-browse-building="drawing"]'))).toHaveCount(2);
  await page.clock.runFor(224);
  const snapshot = () => page.evaluate(() =>
    [".about-intro", ".about-interests"].map(selector => {
      const section = document.querySelector(selector);
      const box = section.getBoundingClientRect();
      const frames = document.querySelectorAll(".browse-mark:not([hidden]) .browse-frame");
      const frame = [...frames].find(rect => {
        const origin = rect.closest(".browse-mark").getBoundingClientRect();
        return Math.abs(origin.x - box.x) < 3 && Math.abs(origin.y - box.y) < 3;
      });
      return {
        drawn: Number(frame?.getAttribute("width") || 0),
        opacity: Number(getComputedStyle(section).opacity),
        placing: Boolean(section.querySelector("[data-browse-placing]")),
      };
    })
  );
  const first = await snapshot();
  await page.clock.runFor(96);
  const next = await snapshot();
  for (const [i, section] of first.entries()) {
    expect(section.drawn).toBeGreaterThan(0);
    expect(section.opacity).toBe(0);
    expect(section.placing).toBe(false);
    expect(next[i].drawn).toBeGreaterThan(section.drawn);
  }
  await page.clock.runFor(832);
  for (const section of await snapshot()) {
    expect(section.opacity).toBeGreaterThan(0);
    expect(section.placing).toBe(true);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".browse-mark, [data-browse-building], [data-browse-placing], [data-browse-queued]")).toHaveCount(0);
});

test("Layout clicks the first corner and drags the frame to the opposite corner", async ({ page }) => {
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.addInitScript(() => {
    window.dragSamples = [];
    function sample() {
      const rect = document.querySelector(".browse-mark:not([hidden]) .browse-frame");
      const section = document.querySelector(".about-intro");
      const box = section?.getBoundingClientRect();
      if (rect && box) {
        const mark = rect.closest(".browse-mark");
        const origin = mark.getBoundingClientRect();
        if (Math.abs(origin.x - box.x) < 1 && Math.abs(origin.y - box.y) < 1) {
          const tip = mark.querySelector(".agent-cursor").getBoundingClientRect();
          const x = tip.left - box.left, y = tip.top - box.top;
          const width = Number(rect.getAttribute("width")), height = Number(rect.getAttribute("height"));
          window.dragSamples.push({
            x, y, w: box.width, h: box.height,
            progress: width / (box.width - 2),
            error: Math.hypot(x - 1 - width, y - 1 - height),
            diagonalError: Math.abs(width / (box.width - 2) - height / (box.height - 2)),
            pulse: Number(mark.querySelector(".browse-press").style.opacity),
            opacity: Number(getComputedStyle(section).opacity),
          });
        }
      }
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  await page.goto("/#/about");
  await expect(page.locator(".about-intro")).toBeVisible();
  await page.clock.runFor(1800);
  const samples = await page.evaluate(() => window.dragSamples);
  expect(samples.some(p => p.progress === 0 && p.x < 3 && p.y < 3 && p.pulse > 0.5)).toBe(true);
  expect(samples.some(p => p.progress > 0.35 && p.progress < 0.65)).toBe(true);
  expect(samples.filter(p => p.progress < 1).every(p => p.opacity === 0)).toBe(true);
  const fade = samples.filter(p => p.opacity > 0 && p.opacity < 1);
  expect(fade.length).toBeGreaterThan(1);
  expect(fade.every(p => p.progress === 1)).toBe(true);
  expect(fade.at(-1).opacity).toBeGreaterThan(fade[0].opacity);
  expect(Math.max(...samples.map(p => p.error))).toBeLessThan(2);
  expect(Math.max(...samples.map(p => p.diagonalError))).toBeLessThan(0.01);
  const end = samples.at(-1);
  expect(end.progress).toBe(1);
  expect(end.y).toBeGreaterThan(end.h - 3);
  expect(end.x).toBeGreaterThan(end.w - 3);
  await expect(page.locator(".about-intro")).toHaveCSS("opacity", "1");
});

test("Content drags a box and places short and wrapped text at the same speed", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 2000));
  await page.goto("/#/about");
  await page.addStyleTag({ content: ".about-greeting p { max-width: 22ch; }" });
  await expect(page.locator(".about-greeting")).toBeVisible();
  await page.evaluate(() => {
    window.textPlacements = [".about-greeting h1", ".about-greeting p"].map(selector => ({
      node: document.querySelector(selector),
      samples: [],
    }));
    function sample(now) {
      for (const { node, samples } of window.textPlacements) {
        const bounds = node.getBoundingClientRect();
        const frames = document.querySelectorAll(".browse-mark:not([hidden]):not([data-browse-pass]) .browse-text-frame");
        const frame = [...frames].find(candidate => {
          const origin = candidate.closest(".browse-mark").getBoundingClientRect();
          return Math.abs(origin.left - bounds.left) < 2 && Math.abs(origin.top - bounds.top) < 2;
        });
        if (!frame) continue;
        const plain = frame.closest(".browse-mark").querySelector(".browse-plain");
        const visibleText = node.hasAttribute("data-browse-plain") ? plain : node;
        const press = frame.parentElement.querySelector(".browse-press");
        const tip = frame.closest(".browse-mark").querySelector(".agent-cursor").getBoundingClientRect();
        const right = bounds.left + Number(frame.getAttribute("x")) + Number(frame.getAttribute("width"));
        const bottom = bounds.top + Number(frame.getAttribute("y")) + Number(frame.getAttribute("height"));
        samples.push({
          now, hidden: getComputedStyle(visibleText).maskImage !== "none",
          width: Number(frame.getAttribute("width")), height: Number(frame.getAttribute("height")),
          pulse: Number(press.style.opacity), error: Math.hypot(tip.x - right, tip.y - bottom),
        });
      }
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  await page.clock.runFor(3700);
  const placements = await page.evaluate(() => window.textPlacements.map(job => job.samples));
  const durations = placements.map(samples => {
    expect(samples.some(sample => sample.hidden && sample.width === 0 && sample.pulse > .5)).toBe(true);
    const drop = samples.findIndex(sample => !sample.hidden);
    expect(drop).toBeGreaterThan(1);
    expect(samples[drop - 1].width).toBeGreaterThan(samples[0].width);
    expect(Math.max(...samples.map(sample => sample.error))).toBeLessThan(2);
    return samples[drop].now - samples[0].now;
  });
  expect(placements[1].at(-1).height).toBeGreaterThan(placements[0].at(-1).height);
  expect(Math.abs(durations[0] - durations[1])).toBeLessThanOrEqual(16);
  expect(durations[0]).toBeGreaterThanOrEqual(464);
  expect(durations[0]).toBeLessThanOrEqual(496);
});

for (const blockStyle of [false, true]) {
  test(`Style clicks to apply ${blockStyle ? "block typography" : "inline emphasis"} instantly`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.clock.install();
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 2000));
    await page.goto("/#/about");
    if (blockStyle) {
      await page.addStyleTag({ content: "#main .about-greeting h1 { text-transform: uppercase; font-weight: 700; }" });
    }
    const heading = page.locator(".about-greeting h1");
    const initialBox = await heading.boundingBox();
    const plain = page.locator(".browse-plain").filter({ hasText: /Hi, I’m Justin/ });
    await page.clock.runFor(1344);
    await expect(heading).toHaveAttribute("data-browse-plain");
    await expect(plain).toHaveCount(1);
    await expect(plain).toHaveCSS("text-transform", "none");
    await expect(plain).toHaveCSS("font-weight", "400");
    await expect(plain).toHaveCSS("font-style", "normal");
    expect((await heading.boundingBox()).height).toBeCloseTo(initialBox.height);
    const styleCursor = plain.locator("..").locator(".browse-format-mark .agent-cursor");
    await expect(styleCursor).toBeHidden();

    for (let frame = 0; frame < 30 && !await styleCursor.isVisible(); frame++) {
      await page.clock.runFor(32);
    }
    await expect(styleCursor).toBeVisible();
    await expect(heading).toHaveAttribute("data-browse-plain");
    await expect(styleCursor.locator(".agent-click")).toHaveCSS("opacity", "0");

    for (let frame = 0; frame < 12 && await heading.getAttribute("data-browse-plain") !== null; frame++) {
      await page.clock.runFor(16);
    }
    await expect(heading).not.toHaveAttribute("data-browse-plain");
    await expect(heading).toHaveCSS("mask-image", "none");
    await expect(plain).toHaveCSS("visibility", "hidden");
    expect(await styleCursor.locator(".agent-click").evaluate(el => Number(getComputedStyle(el).opacity))).toBeGreaterThan(0);
    const tip = await styleCursor.boundingBox();
    const word = await heading.locator("em").boundingBox();
    expect(tip.y).toBeGreaterThan(word.y);
    expect(tip.y).toBeLessThan(word.y + word.height);
    if (blockStyle) {
      const center = await heading.evaluate(el => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const bounds = range.getBoundingClientRect();
        return (bounds.left + bounds.right) / 2;
      });
      expect(Math.abs(tip.x - center)).toBeLessThan(2);
      await expect(heading).toHaveCSS("text-transform", "uppercase");
      await expect(heading).toHaveCSS("font-weight", "700");
    } else {
      expect(tip.x).toBeGreaterThan(word.x);
      expect(tip.x).toBeLessThan(word.x + word.width);
    }
    await expect(heading.locator("em")).toHaveCSS("font-style", "italic");
    expect((await heading.boundingBox()).height).toBeCloseTo(initialBox.height);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(styleCursor).toHaveCount(0);
    await expect(heading).toHaveCSS("mask-image", "none");
  });
}

test("the ring follows filters, supports keyboard wraparound, and bookmarks the captioned project", async ({ page }) => {
  await page.goto("/#/projects?group=Library");
  const ring = page.getByRole("region", { name: "Project previews" });
  const title = page.locator(".project-carousel-title");
  await expect(ring).toHaveAttribute("data-ready", "");
  const count = await page.locator(".project-card").count();
  await expect(ring.getByRole("group")).toHaveCount(count);
  const first = await title.textContent();
  await ring.focus();
  await expect(page.getByRole("button", { name: "Play rotation" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator(".project-carousel-count")).toHaveText(`${count} / ${count}`);
  await page.getByRole("button", { name: "Next project" }).click();
  await expect(title).toHaveText(first.trim());
  await expect(title).toHaveAttribute("href", await page.locator(".project-description").first().getAttribute("href"));
  await page.locator(".project-carousel").getByRole("button", { name: /^Bookmark / }).click();
  await page.getByRole("button", { name: /^Saved/ }).click();
  await expect(page.locator(".project-card")).toHaveCount(1);
  await expect(ring).toHaveCount(0);
  await expect(page.locator(".project-card h2")).toHaveText(first.trim());
  await page.getByRole("searchbox").fill("zzzzz");
  await expect(page.locator(".empty-state")).toBeVisible();
});

test("scrolling and changing views build new sections once, and Calm mode stops the crew", async ({ page }) => {
  await page.goto("/#/about");
  const builds = selector => page.evaluate(s => window.builds.filter(el => el.matches(s)).length, selector);
  await expect.poll(() => builds(".about-intro")).toBe(1);
  await page.locator(".about-intro").getByRole("link", { name: "Email me" }).focus();
  await expect(page.locator(".about-intro")).not.toHaveAttribute("data-browse-building");
  await expect(page.locator(".about-intro")).toHaveCSS("opacity", "1");
  await page.locator("#say-hello").scrollIntoViewIfNeeded();
  await expect.poll(() => builds("#say-hello")).toBe(1);
  await page.evaluate(() => scrollTo(0, 0));
  await page.locator("#say-hello").scrollIntoViewIfNeeded();
  await page.evaluate(() => { location.hash = "/tools?panel=request"; });
  await expect.poll(() => builds(".request-panel")).toBe(1);
  await page.evaluate(() => { location.hash = "/about?section=contact"; });
  await expect(page.locator("#say-hello h2")).toBeFocused();
  await expect.poll(() => builds("#say-hello")).toBe(1);

  const settings = page.locator(".sidebar").getByRole("button", { name: "Appearance and motion settings" });
  await settings.click();
  const preference = page.getByRole("switch", { name: /^Build as I browse/ });
  await preference.uncheck();
  await page.keyboard.press("Escape");
  await expect(page.locator(".browse-assembly")).toHaveCount(0);
  await settings.click();
  await preference.check();
  await page.getByRole("switch", { name: /^Calm mode/ }).check();
  await expect(preference).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.evaluate(() => { location.hash = "/projects"; });
  await expect(page.locator(".project-card").first()).toBeVisible();
  await expect(page.locator(".browse-assembly,.project-carousel")).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".project-card").first()).toBeVisible();
  await expect.poll(() => builds("*")).toBe(0);
});

test("the phone carousel fits and live reduced motion restores the static index and standalone pages", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/#/projects");
  const ring = page.getByRole("region", { name: "Project previews" });
  await expect(ring).toHaveAttribute("data-ready", "");
  await page.getByRole("button", { name: "Next project" }).click();
  await expect(page.locator(".project-carousel-count")).toContainText("2 /");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".browse-assembly,.project-carousel")).toHaveCount(0);
  await expect(page.locator(".project-card").first()).toBeVisible();
  await page.goto("/Pages/Personal/Slopcore.html");
  await expect(page.getByRole("heading", { name: "Slopcore", exact: true })).toBeVisible();
  await expect(page.locator(".browse-assembly")).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(() => page.evaluate(() => window.builds.some(el => el.matches(".collection-section")))).toBe(true);
});

test.describe("touch browsing", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("a horizontal swipe turns the ring and a vertical swipe scrolls the page", async ({ page, context }) => {
    await page.goto("/#/projects");
    const ring = page.getByRole("region", { name: "Project previews" });
    await expect(ring).toHaveAttribute("data-ready", "");
    await page.getByRole("button", { name: "Pause rotation" }).tap();
    await ring.scrollIntoViewIfNeeded();
    const box = await ring.boundingBox();
    const client = await context.newCDPSession(page);
    async function swipe(dx, dy) {
      const x = Math.round(box.x + box.width * 0.7);
      const y = Math.round(box.y + box.height * 0.6);
      await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      for (let step = 1; step <= 8; step++) {
        await client.send("Input.dispatchTouchEvent", {
          type: "touchMove", touchPoints: [{ x: x + dx * step / 8, y: y + dy * step / 8 }],
        });
      }
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }
    const caption = page.locator(".project-carousel-title");
    const first = await caption.textContent();
    await swipe(-205, 0);
    await expect(caption).not.toHaveText(first.trim());
    const before = await page.evaluate(() => scrollY);
    await swipe(0, -190);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before);
  });
});
