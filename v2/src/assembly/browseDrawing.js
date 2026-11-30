const clamp = (value, low, high) => Math.max(low, Math.min(value, high));

function moveTip(mark, x, y, screenX) {
  mark.style.setProperty("--tip-x", `${x}px`);
  mark.style.setProperty("--tip-y", `${y}px`);
  mark.firstElementChild.dataset.flip = String(screenX > innerWidth - 90);
}

function drawDrag(mark, frame, click, area, screenLeft, progress) {
  const drag = clamp((progress - 0.12) / 0.88, 0, 1);
  const fraction = drag * drag * (3 - 2 * drag);
  const width = (area.right - area.left) * fraction;
  const height = (area.bottom - area.top) * fraction;
  frame.setAttribute("x", area.left);
  frame.setAttribute("y", area.top);
  frame.setAttribute("width", width);
  frame.setAttribute("height", height);
  const pulse = Math.min(progress / 0.24, 1);
  click.setAttribute("cx", area.left);
  click.setAttribute("cy", area.top);
  click.setAttribute("r", 3 + 10 * pulse);
  click.style.opacity = String(1 - pulse);
  const x = area.left + width;
  moveTip(mark, x, area.top + height, screenLeft + x);
}

export function dragFrame(node, mark, box) {
  const frame = mark.querySelector(".browse-frame");
  const click = mark.querySelector(".browse-press");
  const dragDuration = clamp(Math.hypot(box.width, box.height) * 0.9, 640, 1050);
  const fadeDuration = 240;
  const duration = dragDuration + fadeDuration;
  return {
    duration,
    draw(progress, bounds) {
      const elapsed = progress * duration;
      const drawing = Math.min(elapsed / dragDuration, 1);
      drawDrag(mark, frame, click, {
        left: 1, top: 1, right: Math.max(1, bounds.width - 1), bottom: Math.max(1, bounds.height - 1),
      }, bounds.left, drawing);
      const fade = clamp((elapsed - dragDuration) / fadeDuration, 0, 1);
      const opacity = 1 - (1 - fade) ** 2;
      frame.style.opacity = String(1 - opacity);
      if (drawing === 1) {
        node.dataset.browseBuilding = "revealing";
        node.style.setProperty("--browse-panel-opacity", opacity);
      }
    },
    finish() {
      delete node.dataset.browseBuilding;
      node.style.removeProperty("--browse-panel-opacity");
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

export function placeText(node, mark, box) {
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
    draw(progress, bounds) {
      // If the caption changes or a resize rewraps the text, hand back the live content.
      if (Math.abs(bounds.width - box.width) > 1 || Math.abs(bounds.height - box.height) > 1 ||
          node.textContent !== originalText) return false;
      const elapsed = progress * duration;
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
        const sinceArrival = elapsed - formatAt - approachDuration;
        const approach = clamp((elapsed - formatAt) / approachDuration, 0, 1);
        const remaining = (1 - approach) ** 2;
        const x = anchor.x + (rtl ? 30 : -30) * remaining;
        const y = anchor.y + 25 * remaining;
        const pulse = clamp(sinceArrival / pulseDuration, 0, 1);
        moveTip(formatter, x, y, bounds.left + x);
        click.style.transform = `scale(${0.5 + 1.4 * pulse})`;
        click.style.opacity = sinceArrival < 0 ? "0" : String(1 - pulse);
        if (sinceArrival < 0) {
          mark.dataset.browsePass = "format";
        } else {
          mark.dataset.browsePass = "applied";
          delete node.dataset.browsePlain;
        }
        return;
      }
      drawDrag(mark, frame, press, area, bounds.left, Math.min(1, elapsed / dragDuration));
      frame.style.opacity = String(1 - clamp((elapsed - dragDuration) / (formatAt - dragDuration), 0, 1));
    },
    finish() {
      delete node.dataset.browsePlacing;
      delete node.dataset.browsePlain;
      delete mark.dataset.browsePass;
      if (plain) {
        delete plain.dataset.browsePlacing;
        plain.replaceChildren();
      }
    },
  };
}
