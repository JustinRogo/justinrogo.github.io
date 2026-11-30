import { useLayoutEffect, useRef } from "react";
import AgentCursor from "./AgentCursor.jsx";
import { assemblyConfig } from "./assemblyConfig.js";
import { dragFrame, placeText } from "./browseDrawing.js";
import "./assembly.css";

// Observe reading units, leaving the controls and the internals of each widget alone.
const homeTargets = [
  '[data-assembly-id="hero-frame"]', ".home-help", ".home-my-day", ".home-ai-corner",
  '[data-assembly-id="featured-heading"]', ".selected-bento .magic-bento__cell", ".home-slopcore", ".home-events-column", ".home-blog-column",
];
const targets = [
  ...homeTargets, ".page-heading", ".about-intro", ".view-about > section", ".about-columns > section",
  ".project-toolbar", ".project-carousel", ".project-tile", ".tool-content > div > section",
  ".view-more section", "#main.collection > header", "#main.collection > section",
  ".collection .project-spotlight", ".activity > .overview", ".activity .analysis-panel", ".activity .metric",
].join(", ");
const copy = "h1, h2, h3, p, .project-carousel-title";
const candidates = targets + ", " + copy;
const cursorRoles = [0, 2, 0, 2]; // Two Layout cursors and two Content cursors.
const workload = lane => lane.pending.size + Number(Boolean(lane.job));

export default function BrowseAssembly({ view, enabled, introBusy = false }) {
  const seen = useRef(new WeakSet());
  const layer = useRef(null);

  useLayoutEffect(() => {
    if (!enabled || !window.IntersectionObserver) return;
    const root = view ? document.querySelector(`#main > [data-view="${view}"]`) : document.getElementById("main");
    if (!root) return;
    if (introBusy) {
      // Home's opening sequence already owns the first screen.
      root.querySelectorAll(candidates).forEach(node => {
        const box = node.getBoundingClientRect();
        if (box.width && box.bottom > 0 && box.top < innerHeight) seen.current.add(node);
      });
      return;
    }

    const crew = Array.from(layer.current.children, (mark, i) => ({
      mark, start: cursorRoles[i] === 0 ? dragFrame : placeText, pending: new Set(), job: null,
    }));
    const framers = crew.filter(lane => lane.start === dragFrame);
    const writers = crew.filter(lane => lane.start === placeText);
    let frame = 0;

    function finish(lane) {
      lane.job?.drawing.finish();
      lane.job = null;
      lane.mark.hidden = true;
    }

    function release(lane, node) {
      if (!lane.pending.delete(node)) return;
      if (lane.start === placeText) node.removeAttribute("data-browse-queued");
      else node.removeAttribute("data-browse-building");
    }

    function startNext(lane, now) {
      for (const node of lane.pending) {
        if (!root.contains(node)) {
          release(lane, node);
          continue;
        }
        const box = node.getBoundingClientRect();
        if (box.width < 2 || box.height < 2 || box.bottom <= 0 || box.top >= innerHeight) {
          release(lane, node);
          continue;
        }
        if (lane.start === placeText && node.closest('[data-browse-building="drawing"]')) continue;
        lane.pending.delete(node);
        node.removeAttribute("data-browse-queued");
        observer.unobserve(node);
        seen.current.add(node);
        const drawing = lane.start(node, lane.mark, box);
        if (!drawing) continue;
        lane.job = { node, drawing, start: now };
        lane.mark.hidden = false;
        return;
      }
    }

    function tick(now) {
      frame = 0;
      if (document.hidden || document.querySelector("dialog[open]")) {
        for (const lane of crew) {
          for (const node of lane.pending) release(lane, node);
          finish(lane);
        }
        return;
      }
      for (const lane of crew) {
        if (!lane.job) startNext(lane, now);
        if (!lane.job) continue;
        const { node, drawing, start } = lane.job;
        const bounds = node.getBoundingClientRect();
        const elapsed = now - start;
        const fade = 150;
        if (!root.contains(node) || !bounds.width || bounds.bottom <= 0 || bounds.top >= innerHeight ||
            elapsed >= drawing.duration + fade) {
          finish(lane);
          continue;
        }
        lane.mark.style.transform = `translate3d(${bounds.left}px,${bounds.top}px,0)`;
        lane.mark.style.opacity = String(Math.min(1, (drawing.duration + fade - elapsed) / fade));
        if (drawing.draw(Math.min(1, elapsed / drawing.duration), bounds) === false) finish(lane);
      }
      if (crew.some(lane => lane.job || lane.pending.size)) frame = requestAnimationFrame(tick);
    }

    const observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        const isCopy = !target.matches(targets);
        const lanes = isCopy ? writers : framers;
        if (!isIntersecting || seen.current.has(target) || document.hidden) {
          for (const lane of lanes) release(lane, target);
          continue;
        }
        const region = target.closest(targets);
        // Keep the heading and paragraph in one frame with the same writer,
        // leaving the second writer available for a different visible frame.
        const owner = isCopy && writers.find(lane =>
          lane.job?.node.closest(targets) === region ||
          [...lane.pending].some(node => node.closest(targets) === region));
        const lane = owner || lanes.reduce((a, b) => workload(a) <= workload(b) ? a : b);
        if (isCopy) {
          if (workload(lane) >= 2) {
            observer.unobserve(target);
            seen.current.add(target);
            continue;
          }
          target.dataset.browseQueued = "";
        } else {
          // Let each cursor reserve its next panel. Keep excess panels immediately readable,
          // and leave nested panels visible while their parent is being built.
          const staged = '[data-browse-building]';
          if (workload(lane) >= 2 || target.closest(staged) || target.querySelector(staged)) {
            observer.unobserve(target);
            seen.current.add(target);
            continue;
          }
          target.dataset.browseBuilding = "drawing";
        }
        lane.pending.add(target);
      }
      if (!frame && crew.some(lane => lane.pending.size)) frame = requestAnimationFrame(tick);
    });

    function observe(node) {
      if (!seen.current.has(node) && node.closest(targets) && !node.closest('dialog, [aria-hidden="true"], .sr-only')) observer.observe(node);
    }
    root.querySelectorAll(candidates).forEach(observe);
    const additions = new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.removedNodes) {
          if (node.nodeType !== 1 || root.contains(node)) continue;
          observer.unobserve(node);
          node.querySelectorAll(candidates).forEach(el => observer.unobserve(el));
        }
        for (const node of record.addedNodes) {
          if (node.nodeType !== 1) continue;
          if (node.matches(candidates)) observe(node);
          node.querySelectorAll(candidates).forEach(observe);
        }
      }
    });
    additions.observe(root, { childList: true, subtree: true });

    const restoreInteraction = event => {
      for (const lane of crew) {
        if (lane.job?.node.contains(event.target)) finish(lane);
        for (const node of lane.pending) {
          if (node.contains(event.target)) {
            release(lane, node);
            observer.unobserve(node);
            seen.current.add(node);
          }
        }
      }
    };
    root.addEventListener("focusin", restoreInteraction);
    root.addEventListener("pointerdown", restoreInteraction, true);
    return () => {
      cancelAnimationFrame(frame);
      additions.disconnect();
      observer.disconnect();
      root.removeEventListener("focusin", restoreInteraction);
      root.removeEventListener("pointerdown", restoreInteraction, true);
      for (const lane of crew) for (const node of lane.pending) release(lane, node);
      crew.forEach(finish);
    };
  }, [view, enabled, introBusy]);

  if (!enabled || introBusy) return null;
  return (
    <div className="browse-assembly" aria-hidden="true" ref={layer}>
      {cursorRoles.map((role, i) => (
        <div key={i} className="browse-mark" hidden style={{ color: assemblyConfig.colors[role] }}>
          <AgentCursor color={assemblyConfig.colors[role]} label={assemblyConfig.labels[role]} />
          <svg className="browse-outline" width="1" height="1">
            <rect className={role === 0 ? "browse-frame" : "browse-text-frame"} width="0" height="0" />
            <circle className="browse-press" r="0" />
          </svg>
          {role !== 0 && (
            <>
              <div className="browse-plain" />
              <div className="browse-format-mark" style={{ color: assemblyConfig.colors[3] }}>
                <AgentCursor color={assemblyConfig.colors[3]} label="Style" />
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
