import { useState } from "react";
import CircularCarousel from "../vendor/CircularCarousel.jsx";
import { groupOf, projectHref } from "../content.js";
import { previewPath } from "./Project.jsx";
import { ExternalLink } from "./UI.jsx";
import Icon from "./Icon.jsx";
import "./ProjectCarousel.css";

export default function ProjectCarousel({ projects, saved, onSave }) {
  const [playing, setPlaying] = useState(true);
  const [hovered, setHovered] = useState(false);
  const items = projects.map(project => ({
    project, title: project.title, src: `${previewPath(project)}-480.webp`,
  }));
  return (
    <figure className="project-carousel"
      onPointerEnter={event => setHovered(event.pointerType === "mouse")}
      onPointerLeave={() => setHovered(false)}
      onFocusCapture={event => {
        if (!event.currentTarget.contains(event.relatedTarget) && event.target.matches(":focus-visible")) setPlaying(false);
      }}
    >
      <CircularCarousel
        items={items}
        ariaLabel="Project previews"
        captions
        intro="none"
        autoplay={playing && !hovered ? "drift" : "off"}
        speed={5}
        cardWidth={260}
        minCardWidth={146}
        aspectRatio={1.5}
        tilt={-13}
        parallax={0.12}
        gap={18}
        fadeColor="var(--bg)"
        renderCaption={({ project }, index, stepBy) => (
          <figcaption>
            <div className="project-carousel-copy">
              <span className="project-category">{groupOf(project)} / {project.category}</span>
              <ExternalLink href={projectHref(project)} className="project-carousel-title">
                {project.title} <Icon name="external" size={17} />
              </ExternalLink>
              <p>{project.description}</p>
            </div>
            <div className="project-carousel-controls">
              <button className="icon-button" aria-label="Previous project" onClick={() => stepBy(-1)}><Icon name="previous" /></button>
              <span className="project-carousel-count">{index + 1} / {items.length}</span>
              <button className="icon-button" aria-label="Next project" onClick={() => stepBy(1)}><Icon name="next" /></button>
              <button className="icon-button" aria-label={playing ? "Pause rotation" : "Play rotation"}
                onClick={() => setPlaying(!playing)}>
                <Icon name={playing ? "pause" : "play"} size={17} />
              </button>
              <button className="icon-button" aria-label={`Bookmark ${project.title}`} aria-pressed={saved.includes(project.path)}
                onClick={() => onSave(project.path)}><Icon name="bookmark" size={18} /></button>
            </div>
          </figcaption>
        )}
      />
    </figure>
  );
}
