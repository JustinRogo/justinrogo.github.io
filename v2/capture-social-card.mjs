// Regenerates the homepage's Open Graph image.
// Run `node v2/capture-social-card.mjs` after changing the card or portrait.
import { chromium } from "@playwright/test";
import { build } from "esbuild";
import { encodeHTML } from "entities";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { profile } from "./src/content.js";

const viewport = { width: 1200, height: 630 };
const asset = (path, encoding) => readFile(new URL(path, import.meta.url), encoding);
const [font, portrait, botanicalCss, illustration] = await Promise.all([
  asset("./assets/fonts/Geist.woff2", "base64"),
  asset("./assets/justin.png", "base64"),
  asset("./src/botanical/botanical.css", "utf8"),
  build({
    stdin: {
      contents: `
import { createRoot } from "react-dom/client";
import { Fern, Monstera, Pothos, Wreath } from "./src/botanical/Flora.jsx";
import { loadBotanicalFonts } from "./src/botanical/siteStyle.js";

loadBotanicalFonts();
createRoot(document.querySelector(".card-art")).render(
  <svg viewBox="0 0 1200 630" aria-hidden="true">
    <Monstera transform="translate(1116 252) rotate(31) scale(1.45)" opacity=".57" />
    <Fern length={265} curve={-16} reach={65}
      transform="translate(1142 567) rotate(-38)" opacity=".68" />
    <Fern length={190} curve={37} reach={48}
      transform="translate(1095 563) rotate(27)" opacity=".9" />
    <Pothos curve={[[763, -12], [907, 98], [1139, 30], [1160, 215]]}
      leaves={12} size={29} seed={21} opacity=".77" />
    <Wreath r={162} step={12} transform="translate(904 315)" />
  </svg>
);
`,
      resolveDir: fileURLToPath(new URL(".", import.meta.url)),
      loader: "jsx",
    },
    bundle: true,
    jsx: "automatic",
    minify: true,
    write: false,
  }),
]);
const [first, ...surname] = profile.name.split(" ");

const html = `<!doctype html>
<html lang="en" data-style="botanical" data-theme="dark">
<meta charset="utf-8">
<style>
  @font-face { font-family: Geist; src: url(data:font/woff2;base64,${font}); font-weight: 100 900; }
  ${botanicalCss}
  * { box-sizing: border-box; margin: 0; }
  body { background: var(--bg); }
  .social-card {
    position: relative;
    width: ${viewport.width}px; height: ${viewport.height}px; overflow: hidden;
    display: grid; align-items: center; padding-left: 94px; color: var(--ink);
    background: var(--grain), radial-gradient(ellipse at 76% 45%, var(--tint), transparent 58%),
      linear-gradient(115deg, var(--paper-top), var(--bg) 75%);
  }
  .social-card::after {
    content: ""; position: absolute; inset: 35px;
    border: 1px solid var(--glass-edge); border-radius: 30px 10px 30px 10px;
  }
  .card-art { position: absolute; inset: 0; }
  .card-art svg { display: block; width: 100%; height: 100%; }
  .card-copy { position: relative; }
  .card-copy h1 {
    font: 380 119px/.92 Fraunces, "Iowan Old Style", "Palatino Linotype", Georgia, serif;
    font-variation-settings: "SOFT" 100, "WONK" 1;
    letter-spacing: -.035em;
  }
  .card-copy h1 span { display: block; margin-left: 21px; font-style: italic; color: var(--orange); }
  .card-role { margin-top: 34px; color: var(--accent-fill); font-size: 31px; font-weight: 550; }
  .card-org { margin-top: 8px; color: var(--muted); font-size: 25px; }
  .card-portrait {
    position: absolute; top: 171px; left: 760px;
    width: 288px; height: 288px; padding: 5px;
    border: 1px solid var(--accent-fill); border-radius: 50%; background: var(--paper);
    box-shadow: 0 14px 28px -17px #0a1711;
  }
  .card-portrait img { display: block; width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }
</style>
<main class="social-card">
  <div class="card-art"></div>
  <div class="card-copy">
    <h1>${encodeHTML(first)} <span>${encodeHTML(surname.join(" "))}</span></h1>
    <p class="card-role">${encodeHTML(profile.role)}</p>
    <p class="card-org">${encodeHTML(profile.organization)}</p>
  </div>
  <div class="card-portrait"><img src="data:image/png;base64,${portrait}" alt=""></div>
</main>
</html>`;

const browser = await chromium.launch({
  channel: process.platform === "win32" ? "msedge" : undefined,
});
try {
  const page = await browser.newPage({ viewport, reducedMotion: "reduce" });
  await page.setContent(html, { waitUntil: "load" });
  await page.addScriptTag({ content: illustration.outputFiles[0].text });
  await page.locator(".card-art svg").waitFor();
  const fontSheet = await page.waitForFunction(
    () => Boolean(document.getElementById("botanical-fonts")?.sheet), undefined, { timeout: 5000 },
  ).then(() => true, () => false);
  const frauncesLoaded = fontSheet && await page.evaluate(async () => {
    const faces = await Promise.all([
      document.fonts.load('380 119px "Fraunces"'),
      document.fonts.load('italic 380 119px "Fraunces"'),
    ]);
    await document.fonts.ready;
    return faces.every((faces) => faces.length > 0);
  }).catch(() => false);
  if (!frauncesLoaded) console.warn("Fraunces could not load; the card uses Botanical’s serif fallback.");
  await page.screenshot({
    path: fileURLToPath(new URL("./assets/social-card.jpg", import.meta.url)),
    type: "jpeg",
    quality: 88,
  });
} finally {
  await browser.close();
}
