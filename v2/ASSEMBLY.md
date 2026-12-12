# Homepage assembly experiment

Run `npm run dev:v2` from the repository root. Open:

- Normal visit: `http://127.0.0.1:4392/v2/`
- Force a replay on document load: `http://127.0.0.1:4392/v2/?replayIntro=1#/home`
- See a first visit again: remove `jr-v2-assembly-seen` from localStorage, or use a private window
- Disable the intro for a visit: `http://127.0.0.1:4392/v2/?intro=0#/home`

The intro autoplays on a browser's first visit, remembered under the `jr-v2-assembly-seen` localStorage key once it starts or is interrupted. Reloads, later visits, and returning to Home through the site's navigation keep the page ready to use. If storage is blocked, it falls back to once per document load. Home's header has a **Replay intro** control (a refresh icon on phones). Settings includes **Homepage assembly**, alongside Calm mode. Reduced motion, increased contrast, forced colors, hidden-document state, and Calm mode override autoplay and replay. The replay parameter bypasses the current document's playback flag, not accessibility preferences.

## Architecture

`src/assembly/HomepageAssembly.jsx` provides the target registry, page-load policy, replay/skip controls, cancellation, and decorative overlay. `AssembleReveal` is a React slot: it composes a ref onto its existing child without adding a DOM wrapper. `SectionTitle` passes normal DOM props through to its existing root. Featured project content registers its existing Magic Bento cell through `closest`, without modifying the vendor engine.

The name, role, introduction, Projects and About buttons, and three library shortcuts are ready as soon as Home mounts. The hero frame, name, role, and introduction remain registered for measurement. Keep them out of `assemblyTasks` so preparation leaves them visible. The same sequence runs on replay.

`AssemblyTimeline.js` uses the existing GSAP dependency. It measures visible target bounds at preparation and timeline start, assigns jobs, and moves pointer tips to their measured anchors. Layout enters alone and draws the header, portrait, navigation shell, and visible project tiles with diagonal corner drags. The moving corner of each SVG frame follows the pointer tip. Each frame persists until its surface is revealed. Content writes the houseplant aside and Selected Projects heading. Graphics places the portrait. Layout continues drawing the lower tiles, then leaves. Text uses clipping, navigation and glass use opacity, and placed details and cards use small transforms. Navigation keeps its hit regions stable throughout preparation and playback. Each content agent reuses a target-sized selection guide and a click pulse.

There is one homepage DOM tree throughout. The heading, portrait, links, cards, navigation, and shell are the normal React components. The overlay contains only decorative pointers, guides, and alignment dots. It has no pointer events, accessible content, or keyboard stops. Nothing submits a form or activates an external integration.

The V2 HTML entry puts static page text in the React root for crawlers, readers without JavaScript, and slow connections. It appears only after a 0.4-second delay, and React replaces it on mount, so fast loads go straight to the intro. The existing no-JavaScript link to V1 remains available.

The initial layout is reserved by the actual components. GSAP temporarily owns presentation styles inside lifecycle contexts; it never replaces text, inserts interface copies, or changes layout-driving dimensions. Preparation's temporary opacity styles have their own context, which is restored after the playback context at completion or interruption. This keeps equal-time tween cleanup ordering from leaving content invisible in Firefox. No homepage remount, overlay-to-page crossfade, or final component swap occurs.

## Configuration and choreography

Edit `src/assembly/assemblyConfig.js`:

| Setting | Default |
| --- | --- |
| `enabled` | `true`; build-time master switch |
| `cursorCount` / `mobileCursorCount` | 5 / 4; supported range 3–6 |
| `duration` / `mobileDuration` | 5800 / 4800 ms after preparation. Preparation waits for fonts and normally starts playback 160 ms after they settle, with a four-second startup limit. |
| `crewEntry` | 0.35 of the timeline; Layout works alone for about 2 seconds on desktop / 1.7 on phones |
| `colors` / `labels` | Six presets; the first five accents/job labels are used by default |
| `intensity` | 0.7; guide/pulse strength and placement distance/scale, range 0–1 |
| `oncePerLoad` | `true`; does not repeat when navigating back to Home; set false to repeat on Home activation |
| `oncePerBrowser` | `true`; autoplay only on a browser's first visit; set false to repeat after every reload |

The same file defines `layoutTasks` for the persistent structural guides and `assemblyTasks` for the real component reveals. Both specify target ID, cursor, effect, start fraction, and duration fraction. Anchors derive from the effect and the target's visible bounding box. A cursor's travel is scheduled around its previous job. The four-agent phone crew includes Graphics, which places the portrait on both desktop and phones. Offscreen targets stay ordinarily rendered. These outlines contain no mock content or replacement interface.

To include another existing element, attach a slot and add a corresponding task:

```jsx
<AssembleReveal id="example">
  <section className="existing-component">...</section>
</AssembleReveal>
```

The child must be a DOM element or pass its `ref` and DOM props to its existing root. Keep target IDs unique.

## Interruption, data, and performance

Pointer down, keyboard input, and route changes reveal the ordinary page. Once playback starts, a change in scroll position or viewport dimensions, focus on a control, or late font/hero/navigation geometry changes also end it. Autoplay measures the viewport when playback begins and can resume preparation when a tab becomes visible again. There is no input lock or artificial wait for remote data. Content ready during preparation joins the timeline. Content arriving later uses its normal loading/retry path and stays visible. A watchdog and cleanup path prevent stranded hidden elements.

The sequence is finite. It has no per-frame React state updates or layout-measurement loop. Ambient drift pauses during construction and resumes afterward. Guide paint areas are bounded to their targets. The existing refractive glass remains visually unchanged after handoff. Automated Edge measurements on the glass-heavy 1024px light layout did not consistently sustain 60 FPS, including with the intro disabled; physical-device performance and Safari remain unverified.

## Verification

`npm run test:v2` includes `tests/assembly.spec.mjs`. It checks the solo Layout stage, crew exclusion during that stage, the portrait outline, real-node identity, layout invariance, measured cursor arrivals, style restoration, page-load and forced replay, repeated replay, resizing, keyboard and route interruption, motion preferences, settings, slow data, scrolling, and external-write prevention. Desktop and phone regression tests verify automatic playback on a first visit, none on reloads or later visits, and that replay still works. `tests/botanical.spec.mjs` checks that the introduction stays visible and clicks library shortcuts during preparation, layout, and content placement. Initial/wireframe/construction/completed screenshots are saved at 375px and 1440px under the ignored `.impeccable/review/` directory. Additional read-only review covered 430px, 768px, and 1024px, both themes, and touch emulation.

All implementation changes are V2-owned. Production V1, project destinations, shared integrations, deployment configuration, and npm dependencies are unchanged.

The background host now reads the orchestrator's `busy` context. Selected backgrounds show their still treatment during preparation/assembly, then resume their normal motion policy after completion or interruption. Orbits retains its CSS pause rule; GPU/canvas backgrounds unmount their animated engine while busy. No background owns homepage layout or blocks interaction.
