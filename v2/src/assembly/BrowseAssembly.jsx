import { useLayoutEffect, useRef } from "react";
import AgentCursor from "./AgentCursor.jsx";
import { parkCrew } from "./CrewParking.jsx";
import { assemblyConfig } from "./assemblyConfig.js";
import { carryLink, connectAction, dragFrame, moveTip, placeGraphic, placeText, visibleAction } from "./browseDrawing.js";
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
const titles = "h1, h2, h3, .project-carousel-title";
const copy = titles + ", p";
const candidates = targets + ", " + copy;
const preferredAction = "[data-browse-action]";
// Home's "All projects" repeats the hero link and can now enter the viewport
// while the hero is still assembling. Only carry the link to the hero.
const navigationLinks = "a.button[href], a.text-link[href]:not(.home-projects a), .button-row a[href]";
const browseActions = navigationLinks + ", button.button:not([type='submit'])";
const graphicTargets = "[data-browse-graphic]";
const observedTargets = candidates + ", " + navigationLinks + ", " + graphicTargets;
const cursorRoles = [0, 2, 0, 2]; // Two Layout cursors and two Content cursors.
const dragCorners = [
  { fromRight: false, fromBottom: false },
  { fromRight: true, fromBottom: false },
  { fromRight: false, fromBottom: true },
  { fromRight: true, fromBottom: true },
];
const workload = lane => lane.pending.size + Number(Boolean(lane.job));
const inView = box => box.width >= 2 && box.height >= 2 && box.bottom > 0 && box.top < innerHeight;

function cursorFlight(from, to, handoff) {
  if (!from) return null;
  const x = Math.max(8, Math.min(from.x - (handoff ? 16 : 0), innerWidth - 22));
  const y = Math.max(8, Math.min(from.y + (handoff ? 14 : 0), innerHeight - 43));
  const distance = Math.hypot(to.x - x, to.y - y);
  if (distance < 22) return null;
  return { x, y, duration: Math.min(250, 115 + distance * .24), handoff };
}

export default function BrowseAssembly({ view, enabled, introBusy = false }) {
  const seen = useRef(new WeakSet());
  const carried = useRef(new WeakSet());
  const seenGraphics = useRef(new WeakSet());
  const layer = useRef(null);
  const nextCorner = useRef({ frame: 0, text: 0 });

  useLayoutEffect(() => {
    if (!enabled || !window.IntersectionObserver) return;
    const root = document.getElementById("main");
    if (!root) return;
    if (introBusy) {
      // Home's opening sequence already owns the first screen.
      root.querySelectorAll(candidates).forEach(node => {
        const box = node.getBoundingClientRect();
        if (box.width && box.bottom > 0 && box.top < innerHeight) seen.current.add(node);
      });
      root.querySelectorAll(graphicTargets).forEach(node => {
        if (inView(node.getBoundingClientRect())) seenGraphics.current.add(node);
      });
      return;
    }

    const crew = Array.from(layer.current.querySelectorAll(".browse-mark"), (mark, i) => ({
      mark, role: cursorRoles[i], start: cursorRoles[i] === 0 ? dragFrame : placeText, pending: new Set(), job: null,
    }));
    const framers = crew.filter(lane => lane.start === dragFrame);
    const writers = crew.filter(lane => lane.start === placeText);
    const connector = layer.current.querySelector(".browse-connect-mark");
    const graphicMark = layer.current.querySelector(".browse-graphic-mark");
    const navigation = document.querySelector(".primary-nav");
    const parking = parkCrew(navigation?.closest(".sidebar"));
    const connected = new WeakSet();
    const wiredPages = new WeakMap();
    const sources = new Map(Array.from(navigation?.querySelectorAll("a[href]") ?? [], link => [link.href, link]));
    const linkQueue = new Set();
    const graphicQueue = new Set();
    const placedGraphics = new WeakMap();
    let frame = 0;
    let handoff = null;
    let graphicJob = null;
    let connection = null;
    let scrolled = false;
    const pageOf = node => node.closest("[data-view]") || root;
    const parkedPoint = role => scrolled ? parking?.point(role) : null;

    function updateParking() {
      if (!parking) return;
      const working = new Set();
      for (const lane of crew) {
        if (!lane.job) continue;
        working.add(lane.role);
        if (lane.mark.hasAttribute("data-browse-pass")) working.add(3);
      }
      if (graphicJob) working.add(4);
      if (connection) working.add(5);
      parking.sync(working);
    }

    function startGraphic() {
      for (const graphic of graphicQueue) {
        const page = pageOf(graphic);
        const placed = placedGraphics.get(page) ?? new Set();
        const kind = graphic.dataset.browseGraphic;
        if (!root.contains(graphic) || placed.has(kind)) {
          graphicQueue.delete(graphic);
          continue;
        }
        if (graphic.closest('[data-browse-building="drawing"]')) continue;
        const drawing = placeGraphic(graphic, graphicMark, parkedPoint(4));
        if (!drawing) continue;
        graphicQueue.delete(graphic);
        seenGraphics.current.add(graphic);
        placed.add(kind);
        placedGraphics.set(page, placed);
        graphicJob = { graphic, drawing, start: null };
        return;
      }
    }

    function stopGraphic() {
      graphicJob?.drawing.finish();
      graphicJob = null;
    }

    function startNavigationConnection() {
      for (const action of linkQueue) {
        const source = sources.get(action.href);
        const page = pageOf(action);
        const count = wiredPages.get(page) ?? 0;
        if (!root.contains(action) || !source || count >= 2) {
          linkQueue.delete(action);
          continue;
        }
        if (action.closest("[data-browse-building]") || !visibleAction(action) || !visibleAction(source)) continue;
        linkQueue.delete(action);
        carried.current.add(action);
        wiredPages.set(page, count + 1);
        connection = carryLink(source, action, connector, parkedPoint(5));
        return;
      }
    }

    function startConnection(heading, origin) {
      const page = pageOf(heading);
      const section = heading.closest(targets);
      if (!section || connection || connected.has(page) || wiredPages.has(page) ||
          [...linkQueue].some(link => pageOf(link) === page)) return;
      const actions = section.querySelectorAll(page.querySelector(preferredAction) ? preferredAction : browseActions);
      const action = [...actions].find(control => !control.contains(heading) && visibleAction(control));
      if (!action) return;
      connection = connectAction(heading, action, connector, origin, parkedPoint(5));
      connected.add(page);
    }

    function stopConnection() {
      connection?.finish();
      connection = null;
    }

    function finish(lane, keepTip = false) {
      if (handoff && handoff.panel === lane.job?.node && !handoff.tip) handoff = null;
      lane.job?.drawing.finish();
      lane.job = null;
      if (!keepTip) lane.tip = null;
      delete lane.mark.dataset.browseFlight;
      delete lane.mark.dataset.browseHandoff;
      lane.mark.hidden = true;
    }

    function release(lane, node) {
      if (!lane.pending.delete(node)) return;
      if (lane.start === placeText) node.removeAttribute("data-browse-queued");
      else node.removeAttribute("data-browse-building");
    }

    function startNext(lane, now) {
      const isWriter = lane.start === placeText;
      const role = isWriter ? "text" : "frame";
      for (const node of lane.pending) {
        if (!root.contains(node)) {
          release(lane, node);
          continue;
        }
        const box = node.getBoundingClientRect();
        if (!inView(box)) {
          release(lane, node);
          continue;
        }
        if (isWriter && node.closest('[data-browse-building="drawing"]')) continue;
        lane.pending.delete(node);
        node.removeAttribute("data-browse-queued");
        observer.unobserve(node);
        seen.current.add(node);
        if (!isWriter && !handoff) {
          const title = writers.flatMap(writer => [...writer.pending]).find(text =>
            text.matches(titles) && text.closest(targets) === node && inView(text.getBoundingClientRect()));
          if (title) handoff = { panel: node, title, tip: null };
        }
        const handoffTip = handoff?.title === node ? handoff.tip : null;
        const corner = nextCorner.current[role];
        const drawing = lane.start(node, lane.mark, box, dragCorners[corner], {
          align: handoff?.panel === node,
          handoff: Boolean(handoffTip),
          styleStart: () => parkedPoint(3),
          onStyled: isWriter && node.matches(titles) ? origin => startConnection(node, origin) : undefined,
        });
        if (!drawing) continue;
        nextCorner.current[role] = (corner + 1) % dragCorners.length;
        const origin = drawing.origin(box);
        // Close jobs can reuse the cursor's last on-screen position.
        const nearby = lane.tip && now - lane.tip.at < 340 ? lane.tip : null;
        const dock = !nearby ? parkedPoint(lane.role) : null;
        const from = dock || handoffTip || nearby;
        const flight = cursorFlight(from, { x: box.left + origin.x, y: box.top + origin.y }, Boolean(handoffTip && !dock));
        lane.job = { node, drawing, start: now + (flight?.duration ?? 0), flight };
        if (handoffTip) lane.mark.dataset.browseHandoff = "";
        if (flight) lane.mark.dataset.browseFlight = dock ? "deploy" : flight.handoff ? "handoff" : "travel";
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
        stopConnection();
        stopGraphic();
        linkQueue.clear();
        graphicQueue.clear();
        updateParking();
        return;
      }
      for (const lane of crew) {
        const fade = 150;
        let bounds;
        if (lane.job) {
          const { node, drawing, start } = lane.job;
          bounds = node.getBoundingClientRect();
          if (!root.contains(node) || !inView(bounds) || now >= start + drawing.duration + (lane.pending.size ? 0 : fade)) {
            finish(lane, true);
            bounds = null;
          }
        }
        if (!lane.job) startNext(lane, now);
        if (!lane.job) continue;
        const { node, drawing, start, flight } = lane.job;
        bounds ??= node.getBoundingClientRect();
        const elapsed = now - start;
        lane.mark.style.transform = `translate3d(${bounds.left}px,${bounds.top}px,0)`;
        if (elapsed < 0) {
          const remaining = (-elapsed / flight.duration) ** 2;
          const origin = drawing.origin(bounds);
          const x = origin.x + (flight.x - bounds.left - origin.x) * remaining;
          const y = origin.y + (flight.y - bounds.top - origin.y) * remaining;
          moveTip(lane.mark, x, y, bounds.left + x);
        } else {
          delete lane.mark.dataset.browseFlight;
          if (drawing.draw(Math.min(elapsed, drawing.duration), bounds) === false) {
            finish(lane);
            continue;
          }
        }
        lane.mark.style.opacity = String(Math.min(1, (drawing.duration + fade - elapsed) / fade));
        lane.tip = {
          x: bounds.left + parseFloat(lane.mark.style.getPropertyValue("--tip-x")),
          y: bounds.top + parseFloat(lane.mark.style.getPropertyValue("--tip-y")),
          at: now,
        };
        if (handoff?.panel === node && node.dataset.browseBuilding === "revealing") {
          handoff.tip ??= lane.tip;
        }
      }
      if (!connection) startNavigationConnection();
      if (connection) {
        connection.start ??= now;
        if (!connection.draw(now - connection.start)) {
          stopConnection();
          startNavigationConnection();
        }
      }
      if (!graphicJob) startGraphic();
      if (graphicJob) {
        graphicJob.start ??= now;
        const { drawing, start } = graphicJob;
        const elapsed = now - start;
        if (elapsed >= drawing.duration || !drawing.draw(elapsed)) {
          stopGraphic();
          startGraphic();
        }
      }
      updateParking();
      if (connection || graphicJob || crew.some(lane => lane.job || lane.pending.size)) frame = requestAnimationFrame(tick);
    }

    const observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (target.matches(navigationLinks) && sources.has(target.href)) {
          if (isIntersecting && !carried.current.has(target)) linkQueue.add(target);
          else linkQueue.delete(target);
        }
        if (target.matches(graphicTargets)) {
          if (isIntersecting && !seenGraphics.current.has(target)) graphicQueue.add(target);
          else graphicQueue.delete(target);
        }
        if (!target.matches(candidates) || !target.closest(targets)) continue;
        const isCopy = !target.matches(targets);
        const lanes = isCopy ? writers : framers;
        if (!isIntersecting || document.hidden) {
          for (const lane of lanes) release(lane, target);
          continue;
        }
        if (seen.current.has(target)) continue;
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
          seen.current.add(target);
        }
        lane.pending.add(target);
      }
      if (!frame && (linkQueue.size || graphicQueue.size || crew.some(lane => lane.pending.size))) frame = requestAnimationFrame(tick);
    });

    function observe(node) {
      if (node.closest('dialog, [aria-hidden="true"], .sr-only')) return;
      const matchingLink = node.matches(navigationLinks) && sources.has(node.href) && !carried.current.has(node);
      const graphic = node.matches(graphicTargets) && !seenGraphics.current.has(node);
      if (matchingLink || graphic || (!seen.current.has(node) && node.matches(candidates) && node.closest(targets))) {
        observer.observe(node);
      }
    }
    root.querySelectorAll(observedTargets).forEach(observe);
    const additions = new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.removedNodes) {
          if (node.nodeType !== 1 || root.contains(node)) continue;
          observer.unobserve(node);
          node.querySelectorAll(observedTargets).forEach(el => observer.unobserve(el));
          for (const link of linkQueue) if (node.contains(link)) linkQueue.delete(link);
          for (const graphic of graphicQueue) if (node.contains(graphic)) graphicQueue.delete(graphic);
        }
        for (const node of record.addedNodes) {
          if (node.nodeType !== 1) continue;
          if (node.matches(observedTargets)) observe(node);
          node.querySelectorAll(observedTargets).forEach(observe);
        }
      }
    });
    additions.observe(root, { childList: true, subtree: true });

    const restoreInteraction = event => {
      if (connection?.action.contains(event.target) || connection?.source?.contains(event.target)) stopConnection();
      const touchedGraphic = graphic => graphic.contains(event.target) ||
        graphic.closest("a[href]")?.contains(event.target);
      if (graphicJob && touchedGraphic(graphicJob.graphic)) stopGraphic();
      for (const graphic of graphicQueue) {
        if (touchedGraphic(graphic)) {
          graphicQueue.delete(graphic);
          seenGraphics.current.add(graphic);
        }
      }
      for (const link of linkQueue) {
        if (link.contains(event.target)) {
          linkQueue.delete(link);
          carried.current.add(link);
        }
      }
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
      updateParking();
    };
    const checkLinksOnScroll = () => {
      scrolled = true;
      if (!frame && (linkQueue.size || graphicQueue.size)) frame = requestAnimationFrame(tick);
    };
    const checkLoadedGraphic = () => {
      if (!frame && graphicQueue.size) frame = requestAnimationFrame(tick);
    };
    root.addEventListener("focusin", restoreInteraction);
    root.addEventListener("pointerdown", restoreInteraction, true);
    root.addEventListener("load", checkLoadedGraphic, true);
    navigation?.addEventListener("focusin", restoreInteraction);
    navigation?.addEventListener("pointerdown", restoreInteraction, true);
    window.addEventListener("scroll", checkLinksOnScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      additions.disconnect();
      observer.disconnect();
      root.removeEventListener("focusin", restoreInteraction);
      root.removeEventListener("pointerdown", restoreInteraction, true);
      root.removeEventListener("load", checkLoadedGraphic, true);
      navigation?.removeEventListener("focusin", restoreInteraction);
      navigation?.removeEventListener("pointerdown", restoreInteraction, true);
      window.removeEventListener("scroll", checkLinksOnScroll);
      stopConnection();
      stopGraphic();
      for (const lane of crew) for (const node of lane.pending) release(lane, node);
      crew.forEach(finish);
      parking?.finish();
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
            {role === 0 && <line className="browse-align" />}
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
      <div className="browse-graphic-mark" hidden style={{ color: assemblyConfig.colors[4] }}>
        <AgentCursor color={assemblyConfig.colors[4]} label={assemblyConfig.labels[4]} />
      </div>
      <div className="browse-connect-mark" hidden style={{ color: assemblyConfig.colors[5] }}>
        <AgentCursor color={assemblyConfig.colors[5]} label={assemblyConfig.labels[5]} />
        <svg className="browse-outline" width="1" height="1">
          <path className="browse-wire" pathLength="1" />
          <rect className="browse-source-pulse" width="0" height="0" />
          <rect className="browse-action-pulse" width="0" height="0" />
        </svg>
        <span className="browse-link-payload" hidden />
      </div>
    </div>
  );
}
