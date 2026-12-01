import { useEffect, useLayoutEffect, useRef, useState } from "react";

export function usePageFlow(route, view, order, main) {
  const [flow, setFlow] = useState(() => ({
    route, view, first: view, last: view, reset: false, visited: new Set([view]),
    params: { [view]: route.params },
  }));
  const reset = !route.withinView && (route.restart || view !== flow.view || view !== flow.first);
  if (route !== flow.route) {
    setFlow({
      route, view, reset,
      first: reset ? view : flow.first,
      last: reset ? view : flow.last,
      visited: new Set([...flow.visited, view]),
      params: { ...flow.params, [view]: route.params },
    });
  }

  const { first, last } = flow;
  const startIndex = order.indexOf(first);
  const lastIndex = order.indexOf(last);
  const visible = startIndex === -1 ? [first] : order.slice(startIndex, lastIndex + 1);
  const next = lastIndex === -1 ? undefined : order[lastIndex + 1];
  const boundary = useRef(null);
  const previous = useRef({ first, route });
  const scrolls = useRef({});
  const [reading, setReading] = useState(first);

  useLayoutEffect(() => {
    const old = previous.current;
    previous.current = { first, route };
    if (old.route === route || !flow.reset) return;
    if (first !== old.first) scrolls.current[old.first] = route.scrollY;
    main.current.querySelector(`[data-view="${first}"] h1`)?.focus({ preventScroll: true });
    window.scrollTo({ top: route.restart ? 0 : scrolls.current[first] || 0, behavior: "instant" });
    setReading(first);
  }, [first, flow.reset, main, route]);

  useEffect(() => {
    const views = Array.from(main.current.querySelectorAll("[data-view]:not([hidden])"));
    const sentinel = boundary.current;
    let frame = 0;
    let lastScroll = scrollY;
    let scrolledDown = false;

    function update() {
      frame = 0;
      const readingLine = innerHeight * 0.28;
      const current = views.findLast(section => section.getBoundingClientRect().top <= readingLine) || views[0];
      if (current) setReading(current.dataset.view);
      // Append just one section as the reader approaches the end. A fresh
      // downward scroll is required at the next boundary, even on tall screens.
      if (scrolledDown && sentinel && !sentinel.contains(document.activeElement) &&
          sentinel.getBoundingClientRect().top < innerHeight + 144) {
        scrolledDown = false;
        setFlow(existing => {
          if (existing.first !== first || existing.last !== last) return existing;
          return { ...existing, last: next, visited: new Set([...existing.visited, next]) };
        });
      }
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    function onScroll() {
      scrolledDown ||= scrollY > lastScroll;
      lastScroll = scrollY;
      schedule();
    }
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", schedule);
    };
  }, [first, last, main, next]);

  return {
    first, visible, next, boundary, params: flow.params,
    reading: visible.includes(reading) ? reading : first,
    mounted: [...order, "missing"].filter(id => flow.visited.has(id)),
  };
}
