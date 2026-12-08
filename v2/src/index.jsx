import { Component, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  useClock,
  useMedia,
  useResource,
  useRoute,
  useScrolledFlag,
  useStored,
} from "./hooks.js";
import { integrations, movedProjectPaths } from "./content.js";
import { usePageFlow } from "./usePageFlow.js";
import Home from "./views/Home.jsx";
import Projects from "./views/Projects.jsx";
import Tools from "./views/Tools.jsx";
import About from "./views/About.jsx";
import More, { parseManifest } from "./views/More.jsx";
import Settings from "./components/Settings.jsx";
import Icon from "./components/Icon.jsx";
import { usePortraitRotation } from "./components/ProfilePortrait.jsx";
import { newTabNote } from "./components/UI.jsx";
import PageBackground from "./components/PageBackground.jsx";
import { useSidebarWidth } from "./components/SidebarResize.jsx";
import { Sidebar, Topbar, destinations, themeReveal } from "./components/Shell.jsx";
import HomepageAssembly, {
  AssembleReveal,
  ReplayAssembly,
} from "./assembly/HomepageAssembly.jsx";
import {
  SiteStyleContext,
  loadStyleFonts,
  resolveStyle,
  themeColors,
} from "./botanical/siteStyle.js";
import {
  PREFERENCES_KEY,
  browseAssemblyOn,
  defaultPreferences,
  validPreferences,
} from "./preferences.js";
import { transitionStyle } from "./botanical/styleTransition.js";
import { centerOf, reveal } from "./botanical/reveal.js";
import LivingPothos from "./botanical/LivingPothos.jsx";
import { LeafGlyph } from "./botanical/Flora.jsx";
import "./styles.css";
import "./glass-theme.css";
import "./layout.css";
import "./botanical/botanical.css";
import "./riso/riso.css";

const viewTitle = (view) =>
  view === "home"
    ? "Justin Rogowski · UConn Law Library"
    : `${destinations.find(([id]) => id === view)?.[1] || "Page not found"} · Justin Rogowski`;
const TOPBAR_DOCK_SCROLL = 12; // Roughly where the desktop bar reaches the top of the screen.
const pageOrder = destinations.map(([id]) => id);
const emptyParams = new URLSearchParams();

function App() {
  const sidebar = useSidebarWidth();
  const route = useRoute();
  const valid = destinations.some(([id]) => id === route.view);
  const active = valid ? route.view : "missing";
  const main = useRef(null);
  const flow = usePageFlow(route, active, pageOrder, main);
  const [preferences, setPreferences] = useStored(
    PREFERENCES_KEY,
    defaultPreferences,
    validPreferences,
  );
  // Botanical is the default; the others apply only to visitors who chose them.
  const siteStyle = resolveStyle(preferences.style);
  const botanical = siteStyle === "botanical";
  const riso = siteStyle === "riso";
  const [saved, setSaved] = useStored(
    "jr-v2-saved",
    [],
    (p) => Array.isArray(p) && p.every((v) => typeof v === "string"),
  );
  const [settings, setSettings] = useState(false);
  const [visible, setVisible] = useState(() => !document.hidden);
  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", update);
    update();
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  useScrolledFlag(TOPBAR_DOCK_SCROLL);
  const systemDark = useMedia("(prefers-color-scheme: dark)");
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const fine = useMedia("(hover: hover) and (pointer: fine)");
  const highContrast = useMedia("(prefers-contrast: more)");
  const compact = useMedia("(max-width: 800px)");
  const forcedColors = useMedia("(forced-colors: active)");
  const theme =
    preferences.theme === "system"
      ? systemDark
        ? "dark"
        : "light"
      : preferences.theme;
  const effects =
    !reduced && !preferences.calm && !highContrast && !forcedColors && visible;
  const portrait = usePortraitRotation(main, effects && !settings, flow.visible);
  const projects = useResource("../data/pages.json", parseManifest);
  const weather = useResource(integrations.weather);
  const time = useClock();
  const aboutSection = active === "about" ? route.params.get("section") : null;
  useEffect(() => {
    document.title = viewTitle(active);
  }, [active]);
  // Layout effect: a style switch inside a view transition must land in the
  // same commit as the React update.
  useLayoutEffect(() => {
    const el = document.documentElement;
    el.dataset.theme = theme;
    el.dataset.style = siteStyle;
    el.dataset.calm = String(!effects);
    // Botanical's one-time flourishes follow motion preferences only, so they
    // don't replay whenever the tab is hidden and shown again.
    el.dataset.flourish =
      !reduced && !preferences.calm && !highContrast && !forcedColors ? "on" : "off";
    el.dataset.atmosphere = String(preferences.atmosphere);
    document.querySelector('meta[name="theme-color"]').content =
      themeColors[siteStyle][theme === "dark" ? "dark" : "light"];
  }, [theme, siteStyle, effects, preferences.atmosphere, preferences.calm, reduced, highContrast, forcedColors]);
  useEffect(() => {
    loadStyleFonts(siteStyle);
  }, [siteStyle]);
  const changeStyle = (style, origin) =>
    transitionStyle(
      style,
      () => setPreferences((current) => ({ ...current, style })),
      { animate: effects, origin },
    );
  useEffect(() => {
    if (!Array.isArray(saved)) setSaved([]);
    else if (saved.some((path) => movedProjectPaths[path]))
      setSaved([...new Set(saved.map((path) => movedProjectPaths[path] || path))]);
  }, [saved]);
  useLayoutEffect(() => {
    const id = { strengths: "cliftonstrengths", contact: "say-hello" }[
      aboutSection
    ];
    if (!id) return;
    const section = main.current?.querySelector(`#${id}`);
    section?.scrollIntoView({ block: "start", behavior: "instant" });
    section?.querySelector("h2")?.focus({ preventScroll: true });
  }, [aboutSection, route]);
  useEffect(() => {
    const previous = history.scrollRestoration;
    history.scrollRestoration = "manual";
    return () => {
      history.scrollRestoration = previous;
    };
  }, []);
  const toggleSave = (path) =>
    setSaved((items) =>
      (Array.isArray(items) ? items : []).includes(path)
        ? items.filter((p) => p !== path)
        : [...(Array.isArray(items) ? items : []), path],
    );
  const safeSaved = Array.isArray(saved) ? saved : [];
  const render = (view) =>
    ({
      home: (
        <Home
          projects={projects}
          portrait={portrait}
          effects={effects && flow.visible.includes("home")}
          theme={theme}
          fine={fine}
          route={route}
        />
      ),
      projects: (
        <Projects
          projects={projects}
          params={flow.params.projects || emptyParams}
          saved={safeSaved}
          onSave={toggleSave}
          effects={effects && fine && flow.visible.includes("projects")}
          showCarousel={!preferences.calm && !reduced && !forcedColors && !highContrast && flow.visible.includes("projects")}
          theme={theme}
        />
      ),
      tools: (
        <Tools
          params={flow.params.tools || emptyParams}
        />
      ),
      about: <About portrait={portrait} effects={effects && flow.visible.includes("about")} fine={fine} />,
      more: (
        <More
          weather={weather}
          onSettings={() => setSettings(true)}
          effects={effects}
          projectPages={projects.data?.pages}
        />
      ),
      missing: (
        <div className="page-heading">
          <h1 tabIndex={-1}>A little off the map.</h1>
          <p>
            This view doesn’t exist. <a href="#/home">Head home</a> or{" "}
            <a href="#/projects">browse the projects</a>.
          </p>
        </div>
      ),
    })[view];
  return (
    <SiteStyleContext.Provider value={siteStyle}>
    <HomepageAssembly
      active={flow.reading === "home"}
      view={flow.first}
      browseEnabled={effects && !settings && browseAssemblyOn(preferences)}
      enabled={effects && preferences.intro !== false && !settings}
    >
      <PageBackground
        siteStyle={siteStyle}
        preferences={preferences}
        moving={effects}
        theme={theme}
        fine={fine}
        suppressed={highContrast || forcedColors}
      />
      <span id={newTabNote} hidden>
        Opens in a new tab
      </span>
      <a
        href="#main"
        className="skip-link"
        onClick={(e) => {
          e.preventDefault();
          main.current.focus();
        }}
      >
        Skip to content
      </a>
      <Sidebar
        sidebar={sidebar}
        active={flow.reading}
        effects={effects}
        pages={projects.data?.pages}
        compact={compact}
        onSettings={() => setSettings(true)}
        onContact={(event) => {
          if (
            aboutSection !== "contact" ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey ||
            event.altKey
          )
            return;
          event.preventDefault();
          const section = main.current?.querySelector("#say-hello");
          section?.scrollIntoView({
            block: "start",
            behavior: "instant",
          });
          section?.querySelector("h2")?.focus({ preventScroll: true });
        }}
      />
      <div className="workspace" id="workspace">
        <Topbar
          weather={weather}
          time={time}
          theme={theme}
          onStyle={changeStyle}
          onToggleTheme={(next, button) =>
            // The new theme radiates out from this button.
            reveal(
              () => setPreferences((current) => ({ ...current, theme: next })),
              { animate: effects, origin: centerOf(button), ...themeReveal(siteStyle) },
            )
          }
        >
          <ReplayAssembly />
        </Topbar>
        <main id="main" tabIndex={-1} ref={main}>
          {flow.mounted.map((view) => (
            <div
              key={view}
              data-view={view}
              hidden={!flow.visible.includes(view)}
              data-continued={flow.visible.includes(view) && view !== flow.first ? "" : undefined}
              className={`view view-${view}`}
            >
              {render(view)}
            </div>
          ))}
          {flow.next && (
            <div className="page-continuation" ref={flow.boundary}>
              <a className="text-link" href={`#/${flow.next}`}>
                Continue to {destinations.find(([id]) => id === flow.next)[1]} <Icon name="arrow" size={17} />
              </a>
            </div>
          )}
        </main>
        <AssembleReveal id="footer">
          <footer className="app-footer">
            {botanical && compact && (
              <LivingPothos placement="footer" moving={effects} />
            )}
            {botanical ? (
              <span>
                Grown with{" "}
                <LeafGlyph size={13} className="footer-leaf" />
                <span className="sr-only">care</span> by Justin
              </span>
            ) : riso ? (
              <span>Printed by Justin, in three inks</span>
            ) : (
              <span>Built with ✨ by Justin</span>
            )}
            <a href="/original.html">
              Original site <Icon name="external" size={14} />
            </a>
          </footer>
        </AssembleReveal>
      </div>
      {settings && (
        <Settings
          preferences={preferences}
          setPreferences={setPreferences}
          onStyle={changeStyle}
          reduced={reduced}
          onClose={() => setSettings(false)}
        />
      )}
    </HomepageAssembly>
    </SiteStyleContext.Provider>
  );
}
class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="fatal-error">
        <h1>Something didn’t load.</h1>
        <p>Please reload the page or visit the original site.</p>
        <button className="button" onClick={() => location.reload()}>
          Reload
        </button>
        <a href="/original.html">Original website</a>
      </div>
    ) : (
      this.props.children
    );
  }
}
createRoot(document.getElementById("root")).render(
  <Boundary>
    <App />
  </Boundary>,
);
