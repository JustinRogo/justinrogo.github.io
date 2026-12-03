import { groupOf } from "../content.js";
import { navigateWithinView } from "../hooks.js";
import Icon from "../components/Icon.jsx";
import { ProjectCard } from "../components/Project.jsx";
import ProjectCarousel from "../components/ProjectCarousel.jsx";
import { LoadState } from "../components/UI.jsx";
import MagicBento from "../vendor/MagicBento.jsx";

// Library and UCPEA are both kinds of work, so Work lists them too.
const inGroup = (project, group) =>
  group === "All" ||
  (group === "UCPEA"
    ? project.path.includes("/UCPEA/")
    : group === "Work"
      ? ["Work", "Library"].includes(groupOf(project))
      : groupOf(project) === group);

export function setProjectParams(params, changes, replace = false) {
  const next = new URLSearchParams(params);
  Object.entries(changes).forEach(([key, value]) =>
    value ? next.set(key, value) : next.delete(key),
  );
  const hash = `#/projects${next.size ? `?${next}` : ""}`;
  navigateWithinView(hash, replace);
}
export default function Projects({
  projects,
  params,
  saved,
  onSave,
  effects,
  showCarousel,
  theme,
}) {
  const group = params.get("group") || "All";
  const query = params.get("q") || "";
  const onlySaved = params.get("saved") === "1";
  const pages = projects.data?.pages || [];
  const tileSize = (project) => {
    const index = pages.indexOf(project);
    if (index % 8 === 4 && index + 3 < pages.length) return "tall";
    return [0, 3, 7].includes(index % 8) ? "wide" : "compact";
  };
  const matches = pages.filter(
    (p) =>
      inGroup(p, group) &&
      (!onlySaved || saved.includes(p.path)) &&
      `${p.title} ${p.description} ${p.category}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <>
      <div className="page-heading">
        <h1 tabIndex={-1}>Projects &amp; Pages</h1>
      </div>
      <div className="project-toolbar">
        <label className="search-field">
          <Icon name="search" />
          <span className="sr-only">Search projects</span>
          <input
            type="search"
            value={query}
            onChange={(e) =>
              setProjectParams(params, { q: e.target.value }, true)
            }
            placeholder="Find something interesting…"
          />
        </label>
        <button
          className="button saved-filter"
          aria-pressed={onlySaved}
          onClick={() =>
            setProjectParams(params, { saved: onlySaved ? "" : "1" })
          }
        >
          <Icon name="bookmark" size={17} />
          Saved <span>{saved.length}</span>
        </button>
      </div>
      <div className="filter-row" role="group" aria-label="Project categories">
        {["All", "Work", "Library", "UCPEA", "For Fun"].map((value) => (
          <button
            key={value}
            aria-pressed={group === value}
            onClick={() =>
              setProjectParams(params, { group: value === "All" ? "" : value })
            }
          >
            {value}
            <span>
              {pages.filter((p) => inGroup(p, value)).length}
            </span>
          </button>
        ))}
      </div>
      <div className="results-label" role="status">
        {projects.loading
          ? "Opening the index…"
          : `${matches.length} ${matches.length === 1 ? "project" : "projects"}${onlySaved ? " saved" : ""}`}
      </div>
      <LoadState
        resource={projects}
        message="The project index couldn’t load. Try again, or visit the original site."
      >
        {() =>
          matches.length ? (
            <>
              {showCarousel && matches.length > 1 && (
                <ProjectCarousel key={matches.map(p => p.path).join("|")} projects={matches} saved={saved} onSave={onSave} />
              )}
              <MagicBento
                className="project-bento"
                items={matches.map((project) => ({
                  id: project.path,
                  className: `project-tile project-tile--${tileSize(project)}`,
                  content: (
                    <ProjectCard
                      project={project}
                      tall={tileSize(project) === "tall"}
                      wide={tileSize(project) === "wide"}
                      saved={saved.includes(project.path)}
                      onSave={onSave}
                    />
                  ),
                }))}
                columns={3}
                rowHeight={195}
                radius={12}
                gap={14}
                theme={theme}
                glowColor="#f97316"
                textAutoHide={false}
                enableStars={effects}
                particleCount={38}
                spotlightRadius={320}
                enableSpotlight={effects}
                enableBorderGlow={effects}
                enableTilt={effects}
                enableMagnetism={effects}
                disableAnimations={!effects}
                intro={false}
              />
            </>
          ) : (
            <div className="empty-state">
              <Icon name="search" size={32} />
              <h2>
                {onlySaved
                  ? "Your collection starts here."
                  : "No projects found."}
              </h2>
              <p>
                {onlySaved
                  ? "Save a project with the bookmark button to come back to it."
                  : "Try a different word or browse the full index."}
              </p>
              <button
                className="button"
                onClick={() =>
                  setProjectParams(params, { q: "", group: "", saved: "" })
                }
              >
                Browse all projects
              </button>
            </div>
          )
        }
      </LoadState>
    </>
  );
}
