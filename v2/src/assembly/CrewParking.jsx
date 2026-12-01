import AgentCursor from "./AgentCursor.jsx";
import { assemblyConfig } from "./assemblyConfig.js";

const roles = [0, 2, 3, 4, 5];

export default function CrewParking() {
  return (
    <div className="sidebar-crew" aria-hidden="true">
      {roles.map(role => (
        <div className="sidebar-crew-slot" data-crew-role={role} key={role}>
          <AgentCursor color={assemblyConfig.colors[role]} label={role === 3 ? "Style" : assemblyConfig.labels[role]} />
        </div>
      ))}
    </div>
  );
}

export function parkCrew(sidebar) {
  const parking = sidebar?.querySelector(".sidebar-crew");
  if (!parking) return null;
  const scroll = sidebar.querySelector(".sidebar-scroll");
  const navigation = scroll.querySelector(".primary-nav");
  const branches = scroll.querySelector(".sidebar-branches");
  const slots = new Map(roles.map(role => [role, parking.querySelector(`[data-crew-role="${role}"]`)]));
  const desktop = matchMedia("(min-width: 801px)");

  function fit() {
    const height = parking.offsetHeight;
    const bottom = scroll.getBoundingClientRect().bottom;
    const linksEnd = Math.max(navigation.getBoundingClientRect().bottom, branches.getBoundingClientRect().bottom);
    const fits = desktop.matches && height > 0 && bottom - linksEnd - scroll.scrollTop >= height + 28;
    parking.toggleAttribute("data-crew-ready", fits);
    if (fits) {
      parking.style.setProperty("--crew-top", `${bottom - sidebar.getBoundingClientRect().top - height - 12}px`);
    }
  }

  const resize = typeof ResizeObserver === "function" ? new ResizeObserver(fit) : null;
  if (resize) [sidebar, scroll, navigation, branches, parking].forEach(node => resize.observe(node));
  fit();
  return {
    point(role) {
      const slot = slots.get(role);
      if (!parking.hasAttribute("data-crew-ready") || slot.hasAttribute("data-away")) return null;
      const bounds = slot.firstElementChild.getBoundingClientRect();
      return bounds.width ? { x: bounds.left, y: bounds.top } : null;
    },
    sync(working) {
      for (const [role, slot] of slots) slot.toggleAttribute("data-away", working.has(role));
    },
    finish() {
      resize?.disconnect();
      parking.removeAttribute("data-crew-ready");
      parking.style.removeProperty("--crew-top");
      for (const slot of slots.values()) slot.removeAttribute("data-away");
    },
  };
}
