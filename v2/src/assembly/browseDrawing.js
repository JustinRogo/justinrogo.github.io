const clamp = (value, low, high) => Math.max(low, Math.min(value, high));

export function moveTip(mark, x, y, screenX) {
  mark.style.setProperty("--tip-x", `${x}px`);
  mark.style.setProperty("--tip-y", `${y}px`);
  mark.firstElementChild.dataset.flip = String(screenX > innerWidth - 90);
}

function dragOrigin(area, { fromRight, fromBottom }) {
  return { x: fromRight ? area.right : area.left, y: fromBottom ? area.bottom : area.top };
}

function drawDrag(mark, frame, click, area, screenLeft, progress, corner, coverage = 1) {
  const drag = clamp((progress - 0.12) / 0.88, 0, 1);
  const fraction = drag * drag * (3 - 2 * drag) * coverage;
  const width = (area.right - area.left) * fraction;
  const height = (area.bottom - area.top) * fraction;
  const { fromRight, fromBottom } = corner;
  const { x: startX, y: startY } = dragOrigin(area, corner);
  const x = fromRight ? startX - width : startX + width;
  const y = fromBottom ? startY - height : startY + height;
  frame.setAttribute("x", Math.min(startX, x));
  frame.setAttribute("y", Math.min(startY, y));
  frame.setAttribute("width", width);
  frame.setAttribute("height", height);
  const pulse = Math.min(progress / 0.24, 1);
  click.setAttribute("cx", startX);
  click.setAttribute("cy", startY);
  click.setAttribute("r", 3 + 10 * pulse);
  click.style.opacity = String(1 - pulse);
  moveTip(mark, x, y, screenLeft + x);
}

function frameArea(bounds) {
  return { left: 1, top: 1, right: Math.max(1, bounds.width - 1), bottom: Math.max(1, bounds.height - 1) };
}

export function dragFrame(node, mark, box, corner, { align }) {
  const frame = mark.querySelector(".browse-frame");
  const click = mark.querySelector(".browse-press");
  const guide = mark.querySelector(".browse-align");
  // Start from the visible edge if the preferred one is outside the viewport.
  const fromBottom = box.bottom - 1 < innerHeight && (corner.fromBottom || box.top + 1 < 0);
  const startCorner = { fromRight: corner.fromRight, fromBottom };
  const dragDuration = clamp(Math.hypot(box.width, box.height) * 0.9, 640, 1050);
  const fadeDuration = 240;
  const edge = corner.fromRight ? "left" : "right";
  const sibling = [node.nextElementSibling, node.previousElementSibling].find(neighbor => {
    if (!align || !neighbor) return false;
    const bounds = neighbor.getBoundingClientRect();
    return bounds.width && Math.abs(bounds[edge] - box[edge]) < 2;
  });
  const snapAt = dragDuration - (sibling ? 140 : 0);
  return {
    duration: dragDuration + fadeDuration,
    origin: bounds => dragOrigin(frameArea(bounds), startCorner),
    draw(elapsed, bounds) {
      const area = frameArea(bounds);
      const drawing = Math.min(elapsed / snapAt, 1);
      const snap = sibling ? clamp((elapsed - snapAt) / (dragDuration - snapAt), 0, 1) : 1;
      const coverage = 1 - Math.min(.08, 14 / Math.max(bounds.width, bounds.height)) * (1 - snap) ** 2;
      drawDrag(mark, frame, click, area, bounds.left, drawing, startCorner, coverage);
      if (sibling && elapsed >= snapAt) {
        const x = area[edge];
        guide.setAttribute("x1", x);
        guide.setAttribute("x2", x);
        guide.setAttribute("y1", area.top - 8);
        guide.setAttribute("y2", area.bottom + 8);
        guide.style.opacity = String(elapsed < dragDuration ? 1 : Math.max(0, 1 - (elapsed - dragDuration) / 100));
      }
      const fade = clamp((elapsed - dragDuration) / fadeDuration, 0, 1);
      const opacity = 1 - (1 - fade) ** 2;
      frame.style.opacity = String(1 - opacity);
      if (elapsed >= dragDuration) {
        node.dataset.browseBuilding = "revealing";
        node.style.setProperty("--browse-panel-opacity", opacity);
      }
    },
    finish() {
      guide.style.opacity = "0";
      delete node.dataset.browseBuilding;
      node.style.removeProperty("--browse-panel-opacity");
    },
  };
}

export function placeGraphic(graphic, cursor, parked) {
  const images = [...graphic.querySelectorAll("img")].filter(image => image.getClientRects().length);
  if (images.some(image => !image.complete || !image.naturalWidth)) return null;
  const screenshot = graphic.dataset.browseGraphic === "screenshot";
  const target = screenshot ? images[0] : graphic;
  if (!target) return null;
  const initial = target.getBoundingClientRect();
  if (!initial.width || !initial.height || initial.top >= innerHeight || initial.bottom <= 0) return null;
  const pulse = cursor.querySelector(".agent-click");
  const payload = document.createElement("div");
  payload.className = "browse-graphic-payload";
  Object.assign(payload.style, {
    width: `${initial.width}px`, height: `${initial.height}px`,
  });
  const copy = target.cloneNode(true);
  copy.removeAttribute("data-browse-graphic");
  Object.assign(copy.style, { width: "100%", height: "100%", maxWidth: "none", margin: "0" });
  if (screenshot) {
    const style = getComputedStyle(target);
    Object.assign(copy.style, {
      objectFit: style.objectFit, objectPosition: style.objectPosition, filter: style.filter,
      borderRadius: getComputedStyle(graphic).borderRadius,
    });
    copy.removeAttribute("srcset");
    copy.removeAttribute("sizes");
    copy.loading = "eager";
    copy.src = target.currentSrc;
  }
  payload.append(copy);
  cursor.append(payload);
  target.dataset.browseGraphicInFlight = "";
  cursor.hidden = false;
  const deploy = parked ? 230 : 0;
  const travel = 320;
  const settle = 110;
  const duration = deploy + travel + settle;
  function reveal() {
    delete target.dataset.browseGraphicInFlight;
    payload.hidden = true;
  }
  return {
    duration,
    draw(elapsed) {
      const box = target.getBoundingClientRect();
      if (box.bottom <= 0 || box.top >= innerHeight ||
          Math.abs(box.width - initial.width) > 1 || Math.abs(box.height - initial.height) > 1) return false;
      const carrying = elapsed - deploy;
      const remaining = (1 - clamp(carrying / travel, 0, 1)) ** 2;
      const scale = 1 - (1 - Math.min(.52, 116 / initial.width)) * remaining;
      const x = box.left + 30 * remaining;
      const y = box.top - 28 * remaining;
      payload.style.transform = `translate3d(${x}px,${y}px,0) scale(${scale})`;
      const tipX = x + box.width * scale - 4;
      const tipY = y + box.height * scale - 4;
      if (carrying < 0) {
        payload.hidden = true;
        const left = (-carrying / deploy) ** 2;
        const cursorX = tipX + (parked.x - tipX) * left;
        const cursorY = tipY + (parked.y - tipY) * left;
        moveTip(cursor, cursorX, cursorY, cursorX);
        return true;
      }
      if (carrying < travel) payload.hidden = false;
      moveTip(cursor, tipX, tipY, tipX);
      if (carrying >= travel) {
        reveal();
        const release = clamp((carrying - travel) / settle, 0, 1);
        pulse.style.opacity = String(1 - release);
        pulse.style.transform = `scale(${.75 + release})`;
      }
      return true;
    },
    finish() {
      reveal();
      cursor.hidden = true;
      payload.remove();
      pulse.style.opacity = "0";
    },
  };
}

// A DOM Range returns the painted fragments after wrapping. Inline emphasis can
// split one line into several fragments, so merge them before sizing the frame.
function measureLines(node, box) {
  const fragments = [];
  const runs = [];
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const base = getComputedStyle(node);
  const blockStyle = Number(base.fontWeight) >= 600 || base.textTransform !== "none" ||
    base.fontStyle !== "normal" || base.fontVariantCaps !== "normal";
  let hasFormatting = false;
  let emphasis;
  while (walker.nextNode()) {
    const text = walker.currentNode;
    if (!text.data.trim() || text.parentElement.closest('svg, [aria-hidden="true"], .sr-only')) continue;
    range.selectNodeContents(text);
    const rects = [...range.getClientRects()].filter(rect => rect.width && rect.height);
    if (!rects.length) continue;
    const style = getComputedStyle(text.parentElement);
    hasFormatting ||= style.fontStyle !== "normal" || Number(style.fontWeight) !== 400 ||
      style.textTransform !== "none" || style.fontVariantCaps !== "normal" ||
      style.textDecorationLine !== "none" || style.color !== base.color;
    // For inline emphasis, click the word itself. Block-wide formatting uses
    // the passage as the target, even when it also contains an emphasized word.
    if (!emphasis && !blockStyle && (
      style.fontWeight !== base.fontWeight || style.fontStyle !== base.fontStyle ||
      style.textTransform !== base.textTransform || style.color !== base.color ||
      style.fontVariantCaps !== base.fontVariantCaps || style.textDecorationLine !== "none"
    )) emphasis = rects.find(rect => rect.bottom > 0 && rect.top < innerHeight);
    fragments.push(...rects);
    runs.push({ text, rects });
  }
  const lines = [];
  for (const rect of fragments.sort((a, b) => a.top - b.top || a.left - b.left)) {
    const line = lines.at(-1);
    const top = rect.top - box.top, bottom = rect.bottom - box.top;
    const left = rect.left - box.left, right = rect.right - box.left;
    if (line && top < (line.top + line.bottom) / 2) {
      line.left = Math.min(line.left, left);
      line.right = Math.max(line.right, right);
      line.bottom = Math.max(line.bottom, bottom);
    } else lines.push({ top, bottom, left, right });
  }
  return { lines, runs: hasFormatting ? runs : null, base, emphasis };
}

// Match the live line breaks even when the unstyled spelling or weight would wrap
// differently. Find each wrapped substring from the original text node.
function plainLines(lines, runs, box) {
  const range = document.createRange();
  const copy = lines.map(() => "");
  for (const { text, rects } of runs) {
    range.setStart(text, 0);
    let start = 0;
    for (const [i, rect] of rects.entries()) {
      let end = text.length;
      if (i < rects.length - 1) {
        let low = start + 1;
        let high = end;
        while (low < high) {
          const middle = Math.ceil((low + high) / 2);
          range.setEnd(text, middle);
          const count = [...range.getClientRects()].filter(r => r.width && r.height).length;
          if (count <= i + 1) low = middle;
          else high = middle - 1;
        }
        end = low;
      }
      const y = (rect.top + rect.bottom) / 2 - box.top;
      const line = lines.findIndex(row => y >= row.top && y <= row.bottom);
      if (line !== -1) copy[line] += text.data.slice(start, end);
      start = end;
    }
  }
  return copy;
}

export function placeText(node, mark, box, corner, { handoff, onStyled, styleStart }) {
  const { lines, runs, base, emphasis } = measureLines(node, box);
  const visible = lines.filter(line => box.top + line.bottom > 0 && box.top + line.top < innerHeight);
  if (!visible.length) return null;
  const rtl = base.direction === "rtl";
  const direction = rtl ? "rtl" : "ltr";
  const originalText = node.textContent;
  const frame = mark.querySelector(".browse-text-frame");
  const press = mark.querySelector(".browse-press");
  const plain = runs ? mark.querySelector(".browse-plain") : null;
  const formatter = mark.querySelector(".browse-format-mark");
  const click = formatter.querySelector(".agent-click");
  const first = visible[0];
  const area = {
    left: Math.min(...visible.map(line => line.left)) - 3,
    right: Math.max(...visible.map(line => line.right)) + 3,
    top: Math.max(-box.top, first.top - 2),
    bottom: Math.min(innerHeight - box.top, Math.max(...visible.map(line => line.bottom)) + 2),
  };
  const anchor = emphasis
    ? { x: (emphasis.left + emphasis.right) / 2 - box.left, y: (emphasis.top + emphasis.bottom) / 2 - box.top }
    : { x: (first.left + first.right) / 2, y: (first.top + first.bottom) / 2 };
  const dragDuration = 480;
  const formatAt = dragDuration + 160;
  const approachDuration = 180;
  const pulseDuration = 240;
  const duration = plain ? formatAt + approachDuration + pulseDuration : formatAt;
  let placed = false;
  let styleDeparture;
  if (plain) {
    const text = plainLines(lines, runs, box);
    Object.assign(plain.style, {
      width: `${box.width}px`, height: `${box.height}px`,
      fontFamily: base.fontFamily, fontSize: base.fontSize, color: base.color, direction,
    });
    for (const line of visible) {
      const row = document.createElement("span");
      const height = line.bottom - line.top;
      row.textContent = text[lines.indexOf(line)].trim();
      Object.assign(row.style, {
        left: `${line.left}px`, top: `${line.top}px`, lineHeight: `${height}px`,
      });
      plain.append(row);
    }
    plain.dataset.browsePlacing = "";
    node.dataset.browsePlain = "";
  }
  node.dataset.browsePlacing = "";
  return {
    duration,
    origin: () => dragOrigin(area, corner),
    draw(elapsed, bounds) {
      // If the caption changes or a resize rewraps the text, hand back the live content.
      if (Math.abs(bounds.width - box.width) > 1 || Math.abs(bounds.height - box.height) > 1 ||
          node.textContent !== originalText) return false;
      if (elapsed >= dragDuration && !placed) {
        placed = true;
        if (plain) {
          const rows = [...plain.children];
          const widths = rows.map(row => row.getBoundingClientRect().width);
          rows.forEach((row, i) => {
            const line = visible[i];
            if (widths[i]) row.style.transform = `scaleX(${(line.right - line.left) / widths[i]})`;
          });
          delete plain.dataset.browsePlacing;
        }
        delete node.dataset.browsePlacing;
      }
      if (plain && elapsed >= formatAt) {
        styleDeparture ??= styleStart() ?? false;
        const sinceArrival = elapsed - formatAt - approachDuration;
        const approach = clamp((elapsed - formatAt) / approachDuration, 0, 1);
        const remaining = (1 - approach) ** 2;
        const x = anchor.x + (styleDeparture ? styleDeparture.x - bounds.left - anchor.x : rtl ? 30 : -30) * remaining;
        const y = anchor.y + (styleDeparture ? styleDeparture.y - bounds.top - anchor.y : 25) * remaining;
        const pulse = clamp(sinceArrival / pulseDuration, 0, 1);
        moveTip(formatter, x, y, bounds.left + x);
        if (handoff) mark.style.setProperty("--browse-content-opacity", String(Math.max(0, 1 - approach * 1.55)));
        click.style.transform = `scale(${0.5 + 1.4 * pulse})`;
        click.style.opacity = sinceArrival < 0 ? "0" : String(1 - pulse);
        if (sinceArrival < 0) {
          mark.dataset.browsePass = "format";
        } else {
          mark.dataset.browsePass = "applied";
          if (node.hasAttribute("data-browse-plain")) {
            delete node.dataset.browsePlain;
            onStyled?.(anchor);
          }
        }
        return;
      }
      drawDrag(mark, frame, press, area, bounds.left, Math.min(1, elapsed / dragDuration), corner);
      frame.style.opacity = String(1 - clamp((elapsed - dragDuration) / (formatAt - dragDuration), 0, 1));
    },
    finish() {
      delete node.dataset.browsePlacing;
      delete node.dataset.browsePlain;
      delete mark.dataset.browsePass;
      mark.style.removeProperty("--browse-content-opacity");
      if (plain) {
        delete plain.dataset.browsePlacing;
        plain.replaceChildren();
      }
    },
  };
}

export function visibleAction(control) {
  if (!control.isConnected || control.matches(":disabled") ||
      control.closest('[hidden], [inert], [aria-hidden="true"], [aria-disabled="true"]')) return null;
  const bounds = control.getBoundingClientRect();
  const hit = document.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2);
  return bounds.width && bounds.height && hit && control.contains(hit) ? bounds : null;
}

function outlineAction(outline, bounds, radius) {
  outline.setAttribute("x", bounds.left - 2);
  outline.setAttribute("y", bounds.top - 2);
  outline.setAttribute("width", bounds.width + 4);
  outline.setAttribute("height", bounds.height + 4);
  outline.setAttribute("rx", Math.min(radius, Math.min(bounds.width, bounds.height) / 2) + 2);
}

export function connectAction(heading, action, mark, origin, parked) {
  const wire = mark.querySelector(".browse-wire");
  const pulse = mark.querySelector(".browse-action-pulse");
  const wait = 70;
  const approach = parked ? 260 : 210;
  const trace = 180;
  const settle = 370;
  const radius = parseFloat(getComputedStyle(action).borderTopLeftRadius) || 0;
  return {
    action,
    start: null,
    draw(elapsed) {
      if (elapsed < wait) return true;
      if (elapsed >= wait + approach + trace + settle || !heading.isConnected) return false;
      const headingBox = heading.getBoundingClientRect();
      const actionBox = visibleAction(action);
      if (!headingBox.width || !actionBox) return false;
      const endY = actionBox.top + actionBox.height / 2;
      const leftControl = document.elementFromPoint(actionBox.left - 28, endY)?.closest("a[href], button");
      const fromRight = innerWidth - actionBox.right > 20 && (actionBox.left < 54 || leftControl);
      const endX = fromRight ? actionBox.right + 2 : actionBox.left - 2;
      const startX = clamp(endX + (fromRight ? 44 : -44), 8, innerWidth - 8);
      const startY = Math.max(8, endY - 16);
      const vertical = Math.max(0, endY - startY);
      const horizontal = Math.abs(endX - startX);
      const flightTime = elapsed - wait;
      const progress = clamp((flightTime - approach) / trace, 0, 1);
      const fade = clamp((flightTime - approach - trace) / settle, 0, 1);
      let x, y;
      if (flightTime < approach) {
        const remaining = (1 - flightTime / approach) ** 2;
        x = startX + ((parked?.x ?? headingBox.left + origin.x + 12) - startX) * remaining;
        y = startY + ((parked?.y ?? headingBox.top + origin.y + 12) - startY) * remaining;
      } else {
        const distance = (vertical + horizontal) * progress;
        x = startX + Math.sign(endX - startX) * Math.max(0, distance - vertical);
        y = startY + Math.min(vertical, distance);
      }
      wire.setAttribute("d", `M ${startX} ${startY} V ${endY} H ${endX}`);
      wire.style.strokeDashoffset = String(1 - progress);
      outlineAction(pulse, actionBox, radius);
      pulse.style.opacity = flightTime >= approach + trace ? String(1 - fade) : "0";
      mark.dataset.browseConnect = flightTime < approach ? "approach" : progress < 1 ? "trace" : "pulse";
      mark.style.opacity = String(1 - fade);
      moveTip(mark, x, y, x);
      mark.hidden = false;
      return true;
    },
    finish() {
      mark.hidden = true;
      delete mark.dataset.browseConnect;
    },
  };
}

function navigationWire(source, target, dock) {
  const end = { x: target.left - 2, y: target.top + target.height / 2 };
  if (dock) {
    const start = { x: source.left + source.width / 2, y: source.top - 2 };
    const turn = start.y - Math.min(16, Math.max(0, start.y - end.y) / 2);
    const gutter = clamp(end.x / 2, 6, 12);
    return [start, { x: start.x, y: turn }, { x: gutter, y: turn }, { x: gutter, y: end.y }, end];
  }
  const start = { x: source.right + 2, y: source.top + source.height / 2 };
  const turn = start.x + Math.min(32, Math.max(0, end.x - start.x) / 2);
  return [start, { x: turn, y: start.y }, { x: turn, y: end.y }, end];
}

function pointOnWire(points, fraction) {
  const lengths = points.slice(1).map((point, i) => Math.hypot(point.x - points[i].x, point.y - points[i].y));
  let remaining = lengths.reduce((sum, length) => sum + length, 0) * fraction;
  for (const [i, length] of lengths.entries()) {
    if (length && remaining <= length) {
      const start = points[i], end = points[i + 1];
      return { x: start.x + (end.x - start.x) * remaining / length, y: start.y + (end.y - start.y) * remaining / length };
    }
    remaining -= length;
  }
  return points.at(-1);
}

export function carryLink(source, action, mark, parked) {
  const nav = source.closest(".primary-nav");
  const wire = mark.querySelector(".browse-wire");
  const pickup = mark.querySelector(".browse-source-pulse");
  const drop = mark.querySelector(".browse-action-pulse");
  const payload = mark.querySelector(".browse-link-payload");
  const sourceRadius = parseFloat(getComputedStyle(source).borderTopLeftRadius) || 0;
  const targetRadius = parseFloat(getComputedStyle(action).borderTopLeftRadius) || 0;
  const deploy = parked ? 225 : 0;
  const grab = 170;
  const travel = 820;
  const hold = 250;
  const fade = 390;
  payload.textContent = source.getAttribute("aria-label") || source.textContent.trim();
  return {
    source,
    action,
    start: null,
    draw(elapsed) {
      elapsed -= deploy;
      const sourceBox = visibleAction(source);
      const targetBox = visibleAction(action);
      if (!sourceBox || !targetBox || elapsed >= grab + travel + hold + fade || source.href !== action.href) return false;
      const navBox = nav.getBoundingClientRect();
      const points = navigationWire(sourceBox, targetBox, navBox.width > navBox.height);
      const progress = clamp((elapsed - grab) / travel, 0, 1);
      const fraction = progress * progress * (3 - 2 * progress);
      const dropped = elapsed >= grab + travel;
      const remaining = 1 - clamp((elapsed - grab - travel - hold) / fade, 0, 1);
      let tip = pointOnWire(points, fraction);
      if (elapsed < 0) {
        const left = (-elapsed / deploy) ** 2;
        tip = { x: tip.x + (parked.x - tip.x) * left, y: tip.y + (parked.y - tip.y) * left };
      }
      wire.setAttribute("d", points.map(({ x, y }, i) => `${i ? "L" : "M"} ${x} ${y}`).join(" "));
      wire.style.strokeDashoffset = String(1 - fraction);
      outlineAction(pickup, sourceBox, sourceRadius);
      outlineAction(drop, targetBox, targetRadius);
      pickup.style.opacity = elapsed < 0 ? "0" : String(.88 - .54 * fraction);
      drop.style.opacity = dropped ? String(.9 * remaining) : "0";
      payload.hidden = dropped || elapsed < 0;
      mark.dataset.browseConnect = elapsed < 0 ? "deploy" : dropped ? "drop" : elapsed < grab ? "pickup" : "carry";
      mark.style.opacity = String(remaining);
      moveTip(mark, tip.x, tip.y, tip.x);
      mark.hidden = false;
      return true;
    },
    finish() {
      mark.hidden = true;
      payload.hidden = true;
      pickup.style.opacity = "0";
      delete mark.dataset.browseConnect;
    },
  };
}
