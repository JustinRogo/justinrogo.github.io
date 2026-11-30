const clamp = (value, low, high) => Math.max(low, Math.min(value, high));

function moveTip(mark, x, y, screenX) {
  mark.style.setProperty("--tip-x", `${x}px`);
  mark.style.setProperty("--tip-y", `${y}px`);
  mark.firstElementChild.dataset.flip = String(screenX > innerWidth - 90);
}

// One clockwise path supplies both the visible stroke and the exact point at its tip.
function outline(box, style) {
  const w = box.width - 2, h = box.height - 2;
  const radius = name => {
    const value = style[name];
    const pixels = parseFloat(value) * (value.endsWith("%") ? Math.min(w, h) / 100 : 1);
    return clamp(pixels || 0, 0, Math.min(w, h) / 2);
  };
  const tl = radius("borderTopLeftRadius"), tr = radius("borderTopRightRadius");
  const br = radius("borderBottomRightRadius"), bl = radius("borderBottomLeftRadius");
  return `M${1 + tl},1 H${1 + w - tr} Q${1 + w},1 ${1 + w},${1 + tr}
    V${1 + h - br} Q${1 + w},${1 + h} ${1 + w - br},${1 + h}
    H${1 + bl} Q1,${1 + h} 1,${1 + h - bl}
    V${1 + tl} Q1,1 ${1 + tl},1 Z`;
}

export function traceFrame(node, mark, box) {
  const path = mark.querySelector("path.browse-perimeter");
  let length;
  let width, height;
  const style = getComputedStyle(node);
  const duration = clamp((box.width + box.height) * 1.15, 1000, 1700);
  const surface = node.animate([{ opacity: 0.55 }, { opacity: 1 }], {
    duration, easing: "ease-out",
  });
  return {
    duration,
    draw(progress, bounds) {
      if (bounds.width !== width || bounds.height !== height) {
        width = bounds.width;
        height = bounds.height;
        path.setAttribute("d", outline(bounds, style));
        length = path.getTotalLength();
      }
      // Give short sides time on screen even on a very wide, shallow card.
      const horizontal = width / (width + height);
      const horizontalTime = clamp(horizontal, 0.34, 0.66);
      const half = progress < 0.5 ? 0 : 1;
      const phase = 2 * progress - half;
      const along = phase < horizontalTime
        ? horizontal * phase / horizontalTime
        : horizontal + (1 - horizontal) * (phase - horizontalTime) / (1 - horizontalTime);
      const fraction = (half + along) / 2;
      const tip = path.getPointAtLength(fraction * length);
      path.style.strokeDashoffset = String(1 - fraction);
      moveTip(mark, tip.x, tip.y, bounds.left + tip.x);
    },
    finish() { surface.cancel(); },
  };
}

// A DOM Range returns the painted fragments after wrapping. Inline emphasis can
// split one line into several fragments, so merge them before timing the sweep.
function measureLines(node, box) {
  const fragments = [];
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walker.nextNode()) {
    const text = walker.currentNode;
    if (!text.data.trim() || text.parentElement.closest('svg, [aria-hidden="true"], .sr-only')) continue;
    range.selectNodeContents(text);
    for (const rect of range.getClientRects()) {
      if (rect.width && rect.height) fragments.push(rect);
    }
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
  return lines;
}

export function writeText(node, mark, box) {
  const lines = measureLines(node, box);
  let length = 0;
  const visible = [];
  for (const [i, line] of lines.entries()) {
    if (box.top + line.bottom <= 0 || box.top + line.top >= innerHeight) continue;
    line.start = length;
    length += line.right - line.left;
    line.end = length;
    line.bandTop = i ? (lines[i - 1].bottom + line.top) / 2 : 0;
    line.bandBottom = lines[i + 1] ? (line.bottom + lines[i + 1].top) / 2 : box.height;
    visible.push(line);
  }
  if (!visible.length) return null;
  const rtl = getComputedStyle(node).direction === "rtl";
  const originalText = node.textContent;
  node.dataset.browseWriting = rtl ? "rtl" : "ltr";
  return {
    duration: clamp(250 + length * 1.55, 550, 1500),
    draw(progress, bounds) {
      // If the caption changes or a resize rewraps the text, hand back the live content.
      if (Math.abs(bounds.width - box.width) > 1 || Math.abs(bounds.height - box.height) > 1 ||
          node.textContent !== originalText) return false;
      const distance = progress * length;
      const line = visible.find(row => row.end >= distance) || visible.at(-1);
      const advance = distance - line.start;
      const x = rtl ? line.right - advance : line.left + advance;
      node.style.setProperty("--written-rows", `${Math.max(0, line.bandTop)}px`);
      node.style.setProperty("--writing-height", `${line.bandBottom - line.bandTop}px`);
      node.style.setProperty("--writing-width", `${Math.max(0, rtl ? bounds.width - x : x)}px`);
      const height = line.bottom - line.top;
      mark.style.setProperty("--caret-height", `${height * 0.78}px`);
      moveTip(mark, x, line.bottom - height * 0.12, bounds.left + x);
    },
    finish() {
      delete node.dataset.browseWriting;
      for (const name of ["--written-rows", "--writing-height", "--writing-width"]) node.style.removeProperty(name);
    },
  };
}
