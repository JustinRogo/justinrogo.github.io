import { useEffect, useState } from "react";
import { profile } from "../content.js";
import { PortraitWreath } from "../botanical/Flora.jsx";
import { PortraitInks } from "../riso/RisoArt.jsx";
import { useSiteStyle } from "../botanical/siteStyle.js";

const portraits = ["justin.webp", "justin-library.webp", "justin-plants.webp"];
const rotationInterval = 15_000;

export function usePortraitRotation(main, enabled, visibleViews) {
  const [index, setIndex] = useState(() => Math.floor(Math.random() * portraits.length));
  const homeShown = visibleViews.includes("home");
  const aboutShown = visibleViews.includes("about");

  useEffect(() => {
    if (!enabled || (!homeShown && !aboutShown) || !window.IntersectionObserver) return;

    let interval;
    const onScreen = new Set();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) onScreen.add(entry.target);
        else onScreen.delete(entry.target);
      }
      if (!onScreen.size) {
        window.clearInterval(interval);
        interval = undefined;
      } else if (interval === undefined) {
        interval = window.setInterval(() => {
          setIndex((current) => (current + 1) % portraits.length);
        }, rotationInterval);
      }
    });

    for (const photo of main.current.querySelectorAll("[data-view]:not([hidden]) .portrait-photo")) {
      observer.observe(photo);
    }
    return () => {
      observer.disconnect();
      window.clearInterval(interval);
    };
  }, [main, enabled, homeShown, aboutShown]);

  return portraits[index];
}

export default function ProfilePortrait({ portrait, className = "", orbits = false, wreath = true }) {
  const style = useSiteStyle();
  const photo = (alt) => (
    <img src={`/v2/assets/${portrait}`} alt={alt} width="240" height="240" />
  );
  return (
    <div className={`portrait-stage ${className}`.trimEnd()}>
      {orbits && (
        <>
          <div className="portrait-orbit orbit-one" />
          <div className="portrait-orbit orbit-two" />
        </>
      )}
      {style === "botanical" && wreath && <PortraitWreath />}
      {style === "riso" && wreath && <PortraitInks />}
      {style === "riso" ? (
        // A two-colour print: a cobalt plate for the shadows and a pink plate,
        // slightly off register, for the midtones.
        <div className="portrait-photo riso-photo" data-browse-graphic="portrait">
          <span className="riso-plate riso-plate-blue">{photo(profile.name)}</span>
          <span className="riso-plate riso-plate-pink" aria-hidden="true">{photo("")}</span>
        </div>
      ) : (
        <div className="portrait-photo" data-browse-graphic="portrait">{photo(profile.name)}</div>
      )}
    </div>
  );
}
