import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("https://**/*", route => route.abort());
  await page.addInitScript(() => {
    localStorage.setItem("jr-v2-assembly-seen", "1");
    // Record each real section as its reveal starts, even between test assertions.
    window.builds = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      if (args[0]?.[0]?.opacity === 0.55) window.builds.push(this);
      return animate.apply(this, args);
    };
  });
});

test("two visible sections each get a moving outline and a text reveal at the same time", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 2000));
  await page.goto("/#/about");
  await expect(page.locator(".about-interests")).toBeVisible();
  await page.clock.runFor(160);
  const snapshot = () => page.evaluate(() =>
    [".about-intro", ".about-interests"].map(selector => {
      const section = document.querySelector(selector);
      const box = section.getBoundingClientRect();
      const paths = document.querySelectorAll(".browse-mark:not([hidden]) .browse-perimeter");
      const path = [...paths].find(p => {
        const origin = p.closest(".browse-mark").getBoundingClientRect();
        return Math.abs(origin.x - box.x) < 3 && Math.abs(origin.y - box.y) < 3;
      });
      return {
        drawn: path ? 1 - Number(path.style.strokeDashoffset) : 0,
        written: parseFloat(section.querySelector("[data-browse-writing]")?.style.getPropertyValue("--writing-width") || "0"),
      };
    })
  );
  const first = await snapshot();
  await page.clock.runFor(96);
  const next = await snapshot();
  for (const [i, section] of first.entries()) {
    expect(section.drawn).toBeGreaterThan(0);
    expect(section.written).toBeGreaterThan(0);
    expect(next[i].drawn).toBeGreaterThan(section.drawn);
    expect(next[i].written).toBeGreaterThan(section.written);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".browse-mark, [data-browse-writing], [data-browse-queued]")).toHaveCount(0);
});

test("Layout draws all four edges of the About frame with the cursor on the growing stroke", async ({ page }) => {
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.addInitScript(() => {
    window.traceSamples = [];
    function sample() {
      const path = document.querySelector(".browse-mark:not([hidden]) .browse-perimeter");
      const box = document.querySelector(".about-intro")?.getBoundingClientRect();
      if (path && box && path.hasAttribute("d")) {
        const mark = path.closest(".browse-mark");
        const origin = mark.getBoundingClientRect();
        if (Math.abs(origin.x - box.x) < 1 && Math.abs(origin.y - box.y) < 1) {
          const tip = mark.querySelector(".agent-cursor").getBoundingClientRect();
          const x = tip.left - box.left, y = tip.top - box.top;
          const progress = 1 - Number(path.style.strokeDashoffset);
          const ink = path.getPointAtLength(progress * path.getTotalLength());
          window.traceSamples.push({ x, y, w: box.width, h: box.height, progress, error: Math.hypot(x - ink.x, y - ink.y) });
        }
      }
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  await page.goto("/#/about");
  await expect(page.locator(".about-intro")).toBeVisible();
  await page.clock.runFor(2300);
  await expect.poll(() => page.evaluate(() => window.traceSamples.some(p => p.progress === 1))).toBe(true);
  const samples = await page.evaluate(() => window.traceSamples);
  expect(samples.some(p => p.y < 3 && p.x > p.w * 0.25 && p.x < p.w * 0.75)).toBe(true);
  expect(samples.some(p => p.x > p.w - 3 && p.y > p.h * 0.15 && p.y < p.h * 0.85)).toBe(true);
  expect(samples.some(p => p.y > p.h - 3 && p.x > p.w * 0.25 && p.x < p.w * 0.75)).toBe(true);
  expect(samples.some(p => p.x < 3 && p.y > p.h * 0.15 && p.y < p.h * 0.85)).toBe(true);
  expect(Math.max(...samples.map(p => p.error))).toBeLessThan(2);
  const end = samples.at(-1);
  expect(end.y).toBeLessThan(3);
  expect(end.x).toBeLessThan(50);
});

test("Content reveals wrapped text at the caret and restores it when motion is disabled mid-line", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.goto("/#/tools");
  // Isolate glyph pixels from the decorative background and the cursor overlay.
  await page.addStyleTag({ content: `
    .view { animation: none !important; }
    .view-projects .page-heading { background: black !important; opacity: 1 !important; }
    .view-projects .page-heading h1 { color: white !important; width: 7ch; font: 40px/1.25 Georgia !important; }
    .view-projects .page-heading h1::after { display: none !important; }
    .browse-assembly { opacity: 0; }
  ` });
  await page.evaluate(() => { location.hash = "/projects"; });
  const heading = page.locator(".view-projects h1");
  await expect(heading).toBeVisible();
  let samples;
  for (let i = 0; i < 70 && !samples; i++) {
    await page.clock.runFor(24);
    samples = await heading.evaluate(el => {
      if (!el.hasAttribute("data-browse-writing")) return null;
      const range = document.createRange();
      range.selectNodeContents(el);
      const rows = [...range.getClientRects()].filter(r => r.width && r.height);
      const caret = document.querySelector(".browse-caret").getBoundingClientRect();
      const row = rows.find(r => caret.bottom > r.top && caret.bottom <= r.bottom);
      if (row !== rows[1] || !row || caret.x < row.left + row.width * .32 || caret.x > row.left + row.width * .68) return null;
      const clip = (left, right, r) => ({
        x: Math.ceil(left), y: Math.ceil(r.top), width: Math.floor(right) - Math.ceil(left),
        height: Math.floor(r.bottom) - Math.ceil(r.top),
      });
      return { previous: clip(rows[0].left, rows[0].right, rows[0]), ahead: clip(caret.x + 2, row.right, row) };
    });
  }
  expect(samples).toBeTruthy();
  async function ink(clip) {
    const png = await page.screenshot({ clip });
    return page.evaluate(async data => {
      const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
      const image = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
      const canvas = new OffscreenCanvas(image.width, image.height);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(image, 0, 0);
      const pixels = ctx.getImageData(0, 0, image.width, image.height).data;
      let bright = 0;
      for (let i = 0; i < pixels.length; i += 4) if (pixels[i] > 160) bright++;
      return bright;
    }, png.toString("base64"));
  }
  const before = await ink(samples.ahead);
  const completedLine = await ink(samples.previous);
  expect(completedLine).toBeGreaterThan(20);
  // The as-yet-unwritten suffix must look exactly as it does with its ink removed.
  const noInk = await page.addStyleTag({ content: ".view-projects .page-heading h1 { color: transparent !important; }" });
  expect(await ink(samples.ahead)).toBe(before);
  await noInk.evaluate(el => el.remove());
  const full = await page.addStyleTag({ content: ".view-projects h1 { mask-size: 100% 100%, 0 0 !important; }" });
  expect(Math.abs(await ink(samples.previous) - completedLine)).toBeLessThan(4);
  expect(await ink(samples.ahead)).toBeGreaterThan(before + 15);
  await full.evaluate(el => el.remove());
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(heading).not.toHaveAttribute("data-browse-writing");
  expect(await heading.evaluate(el => getComputedStyle(el).maskImage)).toBe("none");
});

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
