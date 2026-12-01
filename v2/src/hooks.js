import { useEffect, useRef, useState } from "react";
export function useStored(key, initial, validate = () => true) {
  const [value, setValue] = useState(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(key));
      return stored != null && validate(stored) ? stored : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }, [key, value]);
  return [value, setValue];
}
export function useMedia(query) {
  const [matches, setMatches] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const media = matchMedia(query);
    const update = () => setMatches(media.matches);
    media.addEventListener("change", update);
    update();
    return () => media.removeEventListener("change", update);
  }, [query]);
  return matches;
}
const cache = new Map();
export function useResource(url, transform) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState(() => cache.get(url) || { loading: true });
  useEffect(() => {
    if (cache.has(url)) {
      setState(cache.get(url));
      return;
    }
    let alive = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    setState({ loading: true });
    fetch(url, { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return transform ? r.text().then(transform) : r.json();
      })
      .then((data) => {
        const result = { data, loading: false };
        cache.set(url, result);
        if (alive) setState(result);
      })
      .catch((error) => {
        if (alive) setState({ error: error.message, loading: false });
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      alive = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [url, transform, attempt]);
  return {
    ...state,
    retry: () => {
      cache.delete(url);
      setAttempt((n) => n + 1);
    },
  };
}
// Sticky content taller than the screen would keep its lower part out of reach.
export function useFitsViewport(reserved = 0) {
  const ref = useRef(null);
  const [fits, setFits] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const update = () => setFits(node.offsetHeight + reserved <= innerHeight);
    const observer = new ResizeObserver(update);
    observer.observe(node);
    window.addEventListener("resize", update);
    update();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [reserved]);
  return [ref, fits];
}
// Marks the page as scrolled for CSS, without re-rendering the app on every scroll.
export function useScrolledFlag(threshold = 0) {
  useEffect(() => {
    const root = document.documentElement;
    const update = () => root.toggleAttribute("data-scrolled", scrollY > threshold);
    window.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      window.removeEventListener("scroll", update);
      root.removeAttribute("data-scrolled");
    };
  }, [threshold]);
}
export function useClock() {
  const [date, setDate] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => {
      if (!document.hidden) setDate(new Date());
    }, 30000);
    return () => clearInterval(id);
  }, []);
  return date;
}
const withinViewEvent = "site-view-params";

export function navigateWithinView(hash, replace = false) {
  if (hash === location.hash) return;
  if (replace && location.hash.split("?")[0] === hash.split("?")[0]) history.replaceState(history.state, "", hash);
  else history.pushState(null, "", hash);
  window.dispatchEvent(new Event(withinViewEvent));
}

export function useRoute() {
  const read = (withinView = false, restart = false) => {
    const [path, query] = location.hash.slice(1).split("?");
    const view = path?.replace(/^\//, "") || "home";
    const params = new URLSearchParams(query);
    const oldResources = view === "tools" && params.get("panel") === "resources";
    return {
      view: oldResources ? "more" : view,
      params: oldResources ? new URLSearchParams() : params,
      withinView, restart, scrollY: window.scrollY,
    };
  };
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const update = () => setRoute(read());
    const updateParams = () => setRoute(read(true));
    const followPageLink = event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest?.("a");
      const href = link?.getAttribute("href");
      if (!href?.startsWith("#/") || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      event.preventDefault();
      if (href !== location.hash) history.pushState(null, "", href);
      setRoute(read(false, true));
    };
    window.addEventListener("hashchange", update);
    window.addEventListener(withinViewEvent, updateParams);
    document.addEventListener("click", followPageLink);
    return () => {
      window.removeEventListener("hashchange", update);
      window.removeEventListener(withinViewEvent, updateParams);
      document.removeEventListener("click", followPageLink);
    };
  }, []);
  return route;
}
