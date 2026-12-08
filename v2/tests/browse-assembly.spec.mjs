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
  await page.addStyleTag({ content: ".view-about { animation: none; }" });
  await expect(page.locator(".about-interests")).toBeVisible();
  await expect(page.locator(".about-intro, .about-interests").and(page.locator('[data-browse-building="drawing"]'))).toHaveCount(2);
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
  async function advanceUntil(predicate) {
    let sections = await snapshot();
    for (let frame = 0; frame < 40 && !sections.every(predicate); frame++) {
      await page.clock.runFor(32);
      sections = await snapshot();
    }
    return sections;
  }
  const first = await advanceUntil(section => section.drawn > 0);
  await page.clock.runFor(96);
  const next = await snapshot();
  for (const [i, section] of first.entries()) {
    expect(section.drawn).toBeGreaterThan(0);
    expect(section.opacity).toBe(0);
    expect(section.placing).toBe(false);
    expect(next[i].drawn).toBeGreaterThan(section.drawn);
  }
  for (const section of await advanceUntil(section => section.placing)) {
    expect(section.opacity).toBeGreaterThan(0);
    expect(section.placing).toBe(true);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".browse-mark, [data-browse-building], [data-browse-placing], [data-browse-queued]")).toHaveCount(0);
});

test("Layout draws visible frames from opposite top corners", async ({ page }) => {
  const selectors = [".about-intro", ".about-interests"];
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.addInitScript(selectors => {
    window.dragSamples = selectors.map(() => []);
    function sample() {
      const frames = [...document.querySelectorAll(".browse-mark:not([hidden]):not([data-browse-flight]) .browse-frame")];
      for (const [i, selector] of selectors.entries()) {
        const section = document.querySelector(selector);
        if (!section) continue;
        const box = section.getBoundingClientRect();
        const rect = frames.find(frame => {
          const origin = frame.closest(".browse-mark").getBoundingClientRect();
          return Math.abs(origin.x - box.x) < 1 && Math.abs(origin.y - box.y) < 1;
        });
        if (!rect) continue;
        const mark = rect.closest(".browse-mark");
        const tip = mark.querySelector(".agent-cursor").getBoundingClientRect();
        const press = mark.querySelector(".browse-press");
        const startX = Number(press.getAttribute("cx"));
        const startY = Number(press.getAttribute("cy"));
        const x = tip.left - box.left, y = tip.top - box.top;
        const width = Number(rect.getAttribute("width")), height = Number(rect.getAttribute("height"));
        const fromRight = startX > box.width / 2;
        const movingX = Number(rect.getAttribute("x")) + (fromRight ? 0 : width);
        const movingY = Number(rect.getAttribute("y")) + height;
        window.dragSamples[i].push({
          x, y, w: box.width, h: box.height, startX, startY,
          progress: width / (box.width - 2),
          error: Math.hypot(x - movingX, y - movingY),
          diagonalError: Math.abs(width / (box.width - 2) - height / (box.height - 2)),
          pulse: Number(press.style.opacity),
          opacity: Number(getComputedStyle(section).opacity),
        });
      }
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  }, selectors);
  await page.goto("/#/about");
  await expect(page.locator(".about-intro")).toBeVisible();
  await page.clock.runFor(1800);
  const traces = await page.evaluate(() => window.dragSamples);
  const starts = [];
  for (const [i, samples] of traces.entries()) {
    const start = samples.find(p => p.progress === 0 && p.pulse > 0.5);
    expect(start).toBeDefined();
    const fromRight = start.startX > start.w / 2;
    starts.push(fromRight);
    expect(start.startX).toBe(fromRight ? start.w - 1 : 1);
    expect(start.startY).toBe(1);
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
    expect(Math.abs(end.x - (fromRight ? 1 : end.w - 1))).toBeLessThan(2);
    await expect(page.locator(selectors[i])).toHaveCSS("opacity", "1");
  }
  expect(starts).toEqual(expect.arrayContaining([false, true]));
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
        const frames = document.querySelectorAll(".browse-mark:not([hidden], [data-browse-pass], [data-browse-flight]) .browse-text-frame");
        const frame = [...frames].find(candidate => {
          const origin = candidate.closest(".browse-mark").getBoundingClientRect();
          return Math.abs(origin.left - bounds.left) < 2 && Math.abs(origin.top - bounds.top) < 2;
        });
        if (!frame) continue;
        const plain = frame.closest(".browse-mark").querySelector(".browse-plain");
        const visibleText = node.hasAttribute("data-browse-plain") ? plain : node;
        const press = frame.parentElement.querySelector(".browse-press");
        const tip = frame.closest(".browse-mark").querySelector(".agent-cursor").getBoundingClientRect();
        const left = Number(frame.getAttribute("x"));
        const top = Number(frame.getAttribute("y"));
        const width = Number(frame.getAttribute("width"));
        const height = Number(frame.getAttribute("height"));
        const movingX = Number(press.getAttribute("cx")) > left ? left : left + width;
        const movingY = Number(press.getAttribute("cy")) > top ? top : top + height;
        samples.push({
          now, hidden: getComputedStyle(visibleText).maskImage !== "none",
          width, height, pulse: Number(press.style.opacity), error: Math.hypot(tip.x - bounds.left - movingX, tip.y - bounds.top - movingY),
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

test("Layout snaps to its neighbor and hands the heading from Content to Style", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.goto("/#/about");
  await expect(page.locator(".about-intro")).toHaveAttribute("data-browse-building", "drawing");
  const guide = page.locator('.browse-align[style*="opacity: 1"]');
  const flight = page.locator('[data-browse-flight="handoff"]');
  const overlap = page.locator('[data-browse-handoff][data-browse-pass="format"]');
  for (let frame = 0; frame < 45 && !await guide.count(); frame++) await page.clock.runFor(32);
  await expect(guide).toHaveCount(1);
  const alignment = await guide.evaluate(line => {
    const mark = line.closest(".browse-mark");
    const frame = mark.querySelector(".browse-frame");
    const origin = mark.getBoundingClientRect().left;
    const neighbor = document.querySelector(".about-interests").getBoundingClientRect();
    const target = origin + Number(line.getAttribute("x1"));
    const tip = mark.querySelector(".agent-cursor").getBoundingClientRect().x;
    return { aligned: Math.min(Math.abs(target - neighbor.left), Math.abs(target - neighbor.right)),
      gap: Math.abs(target - tip), width: Number(frame.getAttribute("width")) };
  });
  expect(alignment.aligned).toBeLessThan(2);
  expect(alignment.gap).toBeGreaterThan(1);
  expect(alignment.width).toBeGreaterThan(0);
  for (let frame = 0; frame < 20 && !await flight.count(); frame++) await page.clock.runFor(32);
  await expect(flight).toHaveCount(1);
  await expect(page.locator(".about-intro")).toHaveAttribute("data-browse-building", "revealing");
  for (let frame = 0; frame < 37 && !await overlap.count(); frame++) await page.clock.runFor(24);
  await expect(overlap).toHaveCount(1);
  await expect(overlap.locator(".browse-format-mark .agent-cursor")).toBeVisible();
  await expect(overlap.locator(":scope > .agent-cursor")).toBeVisible();
  await expect(page.locator(".about-greeting h1")).toHaveAttribute("data-browse-plain");
  await page.clock.runFor(650);
  await expect(page.locator(".about-greeting h1")).toHaveCSS("mask-image", "none");
});

test("a Layout cursor leaves a skipped section and travels to visible work", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.goto("/#/about");
  const intro = page.locator(".about-intro");
  await expect(intro).toHaveAttribute("data-browse-building", "drawing");
  await page.clock.runFor(360);
  const active = page.locator(".browse-mark:not([hidden])").filter({ has: page.locator(".browse-frame") });
  await expect(active).toHaveCount(2);
  const crew = await active.evaluateAll(marks => marks.map(mark => [...mark.parentElement.children].indexOf(mark)));
  await page.locator("#say-hello").evaluate(node => node.scrollIntoView({ block: "center", behavior: "instant" }));
  const traveling = page.locator('.browse-mark[data-browse-flight="travel"]').filter({ has: page.locator(".browse-frame") });
  for (let frame = 0; frame < 9 && !await traveling.count(); frame++) await page.clock.runFor(24);
  expect(await traveling.count()).toBeGreaterThan(0);
  const mark = traveling.first();
  expect(crew).toContain(await mark.evaluate(node => [...node.parentElement.children].indexOf(node)));
  const tip = () => mark.locator(":scope > .agent-cursor").boundingBox();
  const start = await tip();
  await page.clock.runFor(48);
  const next = await tip();
  expect(Math.hypot(next.x - start.x, next.y - start.y)).toBeGreaterThan(4);
  await expect(intro).not.toHaveAttribute("data-browse-building");
  await expect(intro).toHaveCSS("opacity", "1");
});

test("the desktop crew parks between jobs and Layout deploys from the sidebar after a scroll", async ({ page }) => {
  await page.setViewportSize({ width: 1548, height: 1253 });
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.goto("/#/about");
  const parking = page.locator(".sidebar-crew");
  await expect(parking).toHaveAttribute("data-crew-ready", "");
  await expect(parking.locator(".agent-label")).toHaveText(["Layout", "Content", "Style", "Graphics", "Connect"]);
  await page.clock.runFor(6400);
  await expect(parking.locator("[data-away]")).toHaveCount(0);
  const space = await parking.evaluate(node => {
    const box = node.getBoundingClientRect();
    const branches = document.querySelector(".sidebar-branches").getBoundingClientRect();
    const plant = document.querySelector(".living-pothos-sidebar").getBoundingClientRect();
    return { start: box.top - branches.bottom, end: plant.top - box.bottom };
  });
  expect(space.start).toBeGreaterThan(0);
  expect(space.end).toBeGreaterThan(0);

  await page.evaluate(() => {
    window.layoutDeparture = null;
    const observer = new MutationObserver(() => {
      const frame = document.querySelector('[data-browse-flight="deploy"] .browse-frame');
      if (!frame) return;
      const flying = frame.closest(".browse-mark").firstElementChild.getBoundingClientRect();
      const parked = document.querySelector('[data-crew-role="0"] .agent-cursor').getBoundingClientRect();
      window.layoutDeparture = Math.hypot(flying.x - parked.x, flying.y - parked.y);
      observer.disconnect();
    });
    observer.observe(document.querySelector(".browse-assembly"), { subtree: true, attributes: true, attributeFilter: ["data-browse-flight"] });
  });
  await page.locator("#say-hello").evaluate(node => node.scrollIntoView({ block: "center", behavior: "instant" }));
  for (let frame = 0; frame < 16 && await page.evaluate(() => window.layoutDeparture === null); frame++) {
    await page.clock.runFor(16);
  }
  const departure = await page.evaluate(() => window.layoutDeparture);
  expect(departure).not.toBeNull();
  expect(departure).toBeLessThan(2);
  await expect(parking.locator('[data-crew-role="0"]')).toHaveAttribute("data-away", "");
  await page.clock.runFor(6400);
  await expect(parking.locator("[data-away]")).toHaveCount(0);
});

test("the crew leaves navigation room on short, collapsed, and phone layouts", async ({ page }) => {
  await page.setViewportSize({ width: 1548, height: 1253 });
  await page.goto("/#/about");
  const parking = page.locator(".sidebar-crew");
  await expect(parking).toBeVisible();
  await page.getByRole("button", { name: "Collapse navigation" }).click();
  await expect(parking).toBeHidden();
  await page.getByRole("button", { name: "Expand navigation" }).click();
  await expect(parking).toBeVisible();
  await page.setViewportSize({ width: 1548, height: 610 });
  await expect(parking).toBeHidden();
  await expect(page.getByRole("navigation", { name: "Primary navigation" })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(parking).toBeHidden();
  await page.setViewportSize({ width: 1548, height: 1253 });
  await expect(parking).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(parking).toBeHidden();
});

test("Graphics carries a loaded screenshot and gives it back on motion preference changes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.goto("/#/projects");
  const firstTile = page.locator(".project-tile").first();
  await expect(firstTile).toBeVisible();
  await firstTile.evaluate(node => node.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect.poll(() => firstTile.locator(".project-preview img").first().evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  const graphics = page.locator('.browse-graphic-mark:not([hidden])');
  for (let frame = 0; frame < 95 && !await graphics.count(); frame++) await page.clock.runFor(24);
  await expect(graphics.locator(".agent-label")).toHaveText("Graphics");
  const real = page.locator("[data-browse-graphic-in-flight]");
  await expect(real).toHaveCount(1);
  const src = await real.evaluate(img => img.currentSrc);
  const carried = graphics.locator("img");
  await expect(carried).toHaveAttribute("src", src);
  const pickedUp = await carried.boundingBox();
  await page.clock.runFor(120);
  const moved = await carried.boundingBox();
  expect(moved.width).toBeGreaterThan(pickedUp.width);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(graphics).toHaveCount(0);
  await expect(real).toHaveCount(0);
  await expect(firstTile.locator(".project-preview img").first()).toHaveCSS("mask-image", "none");
});

test("Graphics places the About portrait and CliftonStrengths graphic", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.clock.install();
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.goto("/#/about");
  const portrait = page.locator("#main .about-portrait .portrait-photo");
  const illustration = page.locator("#main .strength-domain-bar");
  const carried = page.locator(".browse-graphic-payload:not([hidden])");
  await expect.poll(() => portrait.locator("img").first().evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  const originalPortrait = await portrait.boundingBox();
  for (let frame = 0; frame < 80 && !await carried.count(); frame++) await page.clock.runFor(24);
  await expect(carried.locator("img")).toHaveAttribute("src", await portrait.locator("img").first().getAttribute("src"));
  await expect(portrait).toHaveAttribute("data-browse-graphic-in-flight", "");
  const during = await portrait.boundingBox();
  expect(during.width).toBeCloseTo(originalPortrait.width);
  expect(during.height).toBeCloseTo(originalPortrait.height);
  await page.clock.runFor(3000);
  await expect(portrait).not.toHaveAttribute("data-browse-graphic-in-flight");

  await illustration.evaluate(node => node.scrollIntoView({ block: "center", behavior: "instant" }));
  for (let frame = 0; frame < 95 && !await carried.count(); frame++) await page.clock.runFor(24);
  await expect(carried.locator(".strength-domain-bar > span")).toHaveCount(4);
  const color = await illustration.locator("span").first().evaluate(segment => getComputedStyle(segment).backgroundColor);
  await expect(carried.locator(".strength-domain-bar > span").first()).toHaveCSS("background-color", color);
  await expect(illustration).toHaveAttribute("data-browse-graphic-in-flight", "");
  await page.clock.runFor(1200);
  await expect(carried).toHaveCount(0);
  await expect(illustration).toHaveCSS("mask-image", "none");
});

for (const route of ["about", "projects"]) {
  test(`Connect wires the real ${route} action after Style`, async ({ page }) => {
    const about = route === "about";
    await page.setViewportSize(about ? { width: 1440, height: 1000 } : { width: 390, height: 844 });
    await page.clock.install();
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page.goto(`/#/${route}`);
    const tile = page.locator(".project-tile").first();
    if (!about) await tile.evaluate(node => node.scrollIntoView({ block: "center", behavior: "instant" }));
    const action = about
      ? page.getByRole("group", { name: "Contact and profiles" }).getByRole("link", { name: "Email me" })
      : tile.getByRole("link", { name: /^Open / });
    const heading = about ? page.locator(".about-greeting h1") : tile.locator("h2");
    const href = await action.getAttribute("href");
    expect(href).toBeTruthy();
    const connection = page.locator(".browse-connect-mark:not([hidden])");
    await expect(connection).toHaveCount(0);
    const trace = connection.and(page.locator('[data-browse-connect="trace"]'));
    for (let frame = 0; frame < 130 && !await trace.count(); frame++) await page.clock.runFor(24);
    await expect(trace).toHaveCount(1);
    await expect(connection.locator(".agent-label")).toHaveText("Connect");
    await expect(connection.locator(".agent-cursor")).toHaveCSS("opacity", "1");
    await expect(heading).toHaveCSS("mask-image", "none");
    const wire = trace.locator(".browse-wire");
    const start = Number(await wire.evaluate(path => path.style.strokeDashoffset));
    await page.clock.runFor(48);
    expect(Number(await connection.locator(".browse-wire").evaluate(path => path.style.strokeDashoffset))).toBeLessThan(start);
    const pulse = connection.and(page.locator('[data-browse-connect="pulse"]'));
    for (let frame = 0; frame < 10 && !await pulse.count(); frame++) await page.clock.runFor(24);
    await expect(pulse).toHaveCount(1);
    const bounds = await action.boundingBox();
    const outline = await pulse.locator(".browse-action-pulse").evaluate(rect => ({
      x: rect.x.baseVal.value, y: rect.y.baseVal.value, width: rect.width.baseVal.value, height: rect.height.baseVal.value,
    }));
    expect(outline.x).toBeCloseTo(bounds.x - 2);
    expect(outline.y).toBeCloseTo(bounds.y - 2);
    expect(outline.width).toBeCloseTo(bounds.width + 4);
    expect(outline.height).toBeCloseTo(bounds.height + 4);
    const tip = await connection.locator(".agent-cursor").boundingBox();
    expect(tip.x).toBeCloseTo(about ? outline.x : outline.x + outline.width, 0);
    expect(tip.y).toBeCloseTo(bounds.y + bounds.height / 2, 0);
    await expect(action).toHaveAttribute("href", href);
    if (about) {
      await action.focus();
      await expect(action).toBeFocused();
    } else {
      await page.emulateMedia({ reducedMotion: "reduce" });
    }
    await expect(connection).toHaveCount(0);
    await expect(action).toBeVisible();
  });
}

for (const dock of [false, true]) {
  test(`Connect carries the Projects hyperlink from the ${dock ? "phone dock" : "sidebar"}`, async ({ page }) => {
    await page.setViewportSize(dock ? { width: 390, height: 844 } : { width: 1440, height: 1000 });
    await page.clock.install();
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page.goto("/#/home");
    const source = page.getByRole("navigation", { name: "Primary navigation" }).getByRole("link", { name: "Projects" });
    const action = page.getByRole("link", { name: "Explore my projects" });
    await expect(action).toHaveAttribute("href", await source.getAttribute("href"));
    if (dock) await action.evaluate(link => link.scrollIntoView({ block: "center", behavior: "instant" }));
    const connector = page.locator(".browse-connect-mark");
    const carrying = connector.and(page.locator('[data-browse-connect="carry"]'));
    for (let frame = 0; frame < 110 && !await carrying.count(); frame++) await page.clock.runFor(32);
    await expect(carrying).toHaveCount(1);
    await expect(carrying.locator(".browse-link-payload")).toHaveText("Projects");
    const wire = carrying.locator(".browse-wire");
    const progress = await wire.evaluate(path => Number(path.style.strokeDashoffset));
    await page.clock.runFor(320);
    expect(await wire.evaluate(path => Number(path.style.strokeDashoffset))).toBeLessThan(progress);
    const dropped = connector.and(page.locator('[data-browse-connect="drop"]'));
    for (let frame = 0; frame < 28 && !await dropped.count(); frame++) await page.clock.runFor(24);
    await expect(dropped).toHaveCount(1);
    const points = await dropped.locator(".browse-wire").evaluate(path => {
      const start = path.getPointAtLength(0);
      const end = path.getPointAtLength(path.getTotalLength());
      return { start: { x: start.x, y: start.y }, end: { x: end.x, y: end.y }, left: path.getBBox().x };
    });
    const [from, to] = await Promise.all([source.boundingBox(), action.boundingBox()]);
    expect(points.start.x).toBeCloseTo(dock ? from.x + from.width / 2 : from.x + from.width + 2, 0);
    expect(points.start.y).toBeCloseTo(dock ? from.y - 2 : from.y + from.height / 2, 0);
    expect(points.end.x).toBeCloseTo(to.x - 2, 0);
    expect(points.end.y).toBeCloseTo(to.y + to.height / 2, 0);
    if (dock) expect(points.left).toBeLessThan(14);
    await page.clock.runFor(320);
    await expect(dropped).toHaveCount(1);
    await expect(page).toHaveURL(/#\/home$/);
    if (dock) {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await expect(connector).toHaveCount(0);
    } else {
      await action.focus();
      await expect(action).toBeFocused();
      await expect(connector).toBeHidden();
      const payload = carrying.locator(".browse-link-payload");
      for (let frame = 0; frame < 20 && !await payload.count(); frame++) await page.clock.runFor(24);
      await expect(payload).toHaveText("About");
    }
  });
}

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
  await page.locator(".project-carousel").evaluate(figure => figure.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(ring).toBeInViewport();
  await page.getByRole("button", { name: "Pause rotation" }).click();
  await expect(page.getByRole("button", { name: "Play rotation" })).toBeVisible();
  const count = page.locator(".project-carousel-count");
  const [current, total] = (await count.innerText()).split("/").map(Number);
  await page.getByRole("button", { name: "Next project" }).click();
  await expect(count).toHaveText(`${current % total + 1} / ${total}`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".browse-assembly,.project-carousel")).toHaveCount(0);
  await expect(page.locator(".project-card").first()).toBeVisible();
  await page.goto("/Pages/Personal/Slopcore/index.html");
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
