import { useMemo } from "react";
import { useFitsViewport } from "../hooks.js";
import TechText from "../vendor/TechText.jsx";
import MagicBento from "../vendor/MagicBento.jsx";
import {
  profile,
  selectedProjects,
  projectHref,
} from "../content.js";
import Icon from "../components/Icon.jsx";
import { GlassLayer } from "../components/Glass.jsx";
import { ExternalLink, LoadState, SectionTitle, newTabLink } from "../components/UI.jsx";
import { AssembleReveal } from "../assembly/HomepageAssembly.jsx";
import { StrengthsPreview } from "../components/Strengths.jsx";
import { MyDay } from "../components/AvailabilityCalendar.jsx";
import AiCorner from "../components/AiCorner.jsx";
import LawEvents from "../components/LawEvents.jsx";
import PocketPart from "../components/PocketPart.jsx";
import { ProjectPreview } from "../components/Project.jsx";
import PlaygroundSpotlights from "../components/PlaygroundSpotlights.jsx";
import ProfilePortrait from "../components/ProfilePortrait.jsx";
import { useSiteStyle } from "../botanical/siteStyle.js";
import { HeroFlora } from "../botanical/Flora.jsx";
import { HeroPrint, StatutesPrint } from "../riso/RisoArt.jsx";
import "./Home.css";

const helpLinks = [
  ["Search the library", "Books, journals, databases, and guides.", "#/tools?panel=catalog", "search"],
  ["Book a meeting", "Find a time that works for both of us.", "#/tools?panel=booking", "calendar"],
  ["Start a request", "Send me a question or project idea.", "#/tools?panel=request", "mail"],
];

function Name({ effects }) {
  // Botanical and Risograph set the name in their own display faces, so the
  // canvas text effect stays off.
  const canvasName = useSiteStyle() === "original";
  return (
    <AssembleReveal id="hero-title">
      <h1 tabIndex={-1} className="tech-heading">
        {effects && canvasName ? (
          <>
            <span className="sr-only">Justin Rogowski</span>
            <span className="tech-name" aria-hidden="true">
              {["Justin", "Rogowski"].map((word, index) => (
                <span className={`tech-line tech-line-${index}`} key={word}>
                  <TechText
                    text={word}
                    fontFamily="Geist"
                    fontWeight={550}
                    fontSize={120}
                    letterSpacing={-0.03}
                    color="currentColor"
                    accentColor="#5d9fff"
                    style={{ color: index ? "var(--orange)" : "var(--ink)" }}
                    align="left"
                    reach={165}
                    strokeWidth={1.5}
                    specks={8}
                    labels={false}
                    guides={false}
                    selection={false}
                    draggable={false}
                    sweep={false}
                    bounce={0.2}
                    clickKick={true}
                    intro="none"
                  />
                </span>
              ))}
            </span>
          </>
        ) : (
          <>
            <span>Justin</span>
            <span>Rogowski</span>
          </>
        )}
      </h1>
    </AssembleReveal>
  );
}

function SelectedProjects({ pages, effects, theme, fine }) {
  const style = useSiteStyle();
  const items = useMemo(() => {
    return selectedProjects.flatMap(({ path, description, action }, index) => {
      const project = pages.find((p) => p.path === path);
      if (!project) return [];
      return {
        id: project.path,
        href: projectHref(project),
        ...newTabLink,
        rowSpan: index === 0 ? 2 : 1,
        content: (
          <>
            <GlassLayer />
            <AssembleReveal
              id={`featured-${index}`}
              closest=".magic-bento__cell"
            >
              <div className={`bento-project bento-project-${index}`}>
                {index === 0 && style !== "botanical" && (
                  <div className="bento-statutes-art" aria-hidden="true">
                    {style === "riso" ? <StatutesPrint /> : <span>§§</span>}
                  </div>
                )}
                <ProjectPreview
                  project={project}
                  className="featured-project-preview"
                  decorative
                  sizes={index === 0 ? "440px" : "200px"}
                />
                <div className="bento-copy">
                  <h3>{project.title}</h3>
                  <p>{description}</p>
                </div>
                <span className="bento-open">
                  <span>{action}</span>
                  <Icon name="external" size={16} />
                </span>
              </div>
            </AssembleReveal>
          </>
        ),
      };
    });
  }, [pages, style]);
  if (!items.length) return <p className="load-state">No selections available. Browse all projects above.</p>;
  return (
    <MagicBento
      items={items}
      columns={2}
      style={{ gridTemplateColumns: "var(--selected-columns, 1fr)", gridAutoRows: "auto" }}
      gap={style === "botanical" ? 0 : 16}
      radius={6}
      theme={theme}
      glowColor={{ botanical: "#c5a46d", riso: "#ff4fa3" }[style] || "#ff8a36"}
      textAutoHide={false}
      enableBorderGlow={effects}
      enableSpotlight={effects && fine}
      enableTilt={effects && fine && style !== "botanical"}
      enableMagnetism={false}
      clickEffect={effects}
      enableStars={false}
      intro={false}
      disableAnimations={!effects}
      className="selected-bento"
    />
  );
}

const TOPBAR_CLEARANCE = 77; // Matches --topbar-clearance in layout.css.
const BELOW_EVENTS = 24;

export default function Home({ projects, portrait, effects, theme, fine }) {
  const [eventsColumn, eventsFit] = useFitsViewport(TOPBAR_CLEARANCE + BELOW_EVENTS);
  const style = useSiteStyle();
  return (
    <>
      <AssembleReveal id="hero-frame">
        <section className="glass-hero glass-host">
          <GlassLayer />
          {style === "botanical" && <HeroFlora />}
          {style === "riso" && <HeroPrint />}
          <div className="hero-copy">
            <Name effects={effects} />
            <AssembleReveal id="hero-role">
              <p className="hero-role">
                {profile.role}
                <span>{profile.organization}</span>
              </p>
            </AssembleReveal>
            <AssembleReveal id="hero-description">
              <p className="hero-description">{profile.intro}</p>
            </AssembleReveal>
            <AssembleReveal id="hero-aside">
              <p className="hero-aside">{profile.introAside}</p>
            </AssembleReveal>
            <div className="button-row hero-actions">
              <a className="button primary" href="#/projects">
                Explore my projects <Icon name="arrow" size={18} />
              </a>
              <a className="button" href="#/about">
                About me <Icon name="about" size={18} />
              </a>
            </div>
          </div>
          <AssembleReveal id="portrait">
            <div className="hero-portrait">
              <ProfilePortrait portrait={portrait} orbits />
              <div className="portrait-contact-actions">
                <a
                  href="#/tools?panel=booking"
                  className="orbit-action orbit-calendar"
                  aria-label="Book a meeting"
                  title="Book a meeting"
                >
                  <Icon name="calendar" size={23} />
                  <span className="orbit-label">Book</span>
                </a>
                <a
                  href="mailto:justin.rogowski@uconn.edu"
                  className="orbit-action orbit-mail"
                  aria-label="Email Justin"
                  title="Email Justin"
                >
                  <Icon name="mail" size={23} />
                  <span className="orbit-label">Email</span>
                </a>
                <ExternalLink
                  href="https://teams.microsoft.com/l/chat/0/0?users=justin.rogowski@uconn.edu"
                  className="orbit-action orbit-teams"
                  aria-label="Start a Teams chat"
                  title="Start a Teams chat"
                >
                  <Icon name="chat" size={23} />
                  <span className="orbit-label">Teams</span>
                </ExternalLink>
                <a
                  href="tel:+18605705109"
                  className="orbit-action orbit-phone"
                  aria-label="Call Justin"
                  title="Call Justin"
                >
                  <Icon name="phone" size={23} />
                  <span className="orbit-label">Call</span>
                </a>
              </div>
              <StrengthsPreview />
            </div>
          </AssembleReveal>
          <section className="home-help" aria-labelledby="home-help-title">
            <h2 id="home-help-title">How can I help?</h2>
            <ul>
              {helpLinks.map(([label, note, href, icon]) => (
                <li key={href}>
                  <a href={href}>
                    <Icon name={icon} size={21} />
                    <span>
                      <strong>{label}</strong>
                      <small>{note}</small>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </section>
      </AssembleReveal>
      <section className="home-projects" aria-labelledby="selected-projects-title">
        <AssembleReveal id="featured-heading">
          <SectionTitle
            glass
            headingProps={{ id: "selected-projects-title" }}
            action={
              <a href="#/projects" className="text-link">
                All projects <Icon name="arrow" size={17} />
              </a>
            }
          >
            Selected Projects
          </SectionTitle>
        </AssembleReveal>
        <LoadState resource={projects} message="Couldn’t load the selected projects.">
          {({ pages }) => (
            <SelectedProjects pages={pages} effects={effects} theme={theme} fine={fine} />
          )}
        </LoadState>
        <a className="text-link library-games-link" href="#/projects?q=Law+Library+Games">
          Browse all law library games <Icon name="arrow" size={17} />
        </a>
      </section>
      <div className="home-updates">
        <AssembleReveal id="my-day">
          <div className="home-my-day"><MyDay /></div>
        </AssembleReveal>
        <AssembleReveal id="ai-corner">
          <div className="home-ai-corner"><AiCorner /></div>
        </AssembleReveal>
      </div>
      <AssembleReveal id="spotlight">
        <section className="home-slopcore" aria-labelledby="home-slopcore-title">
          <SectionTitle
            glass
            headingProps={{ id: "home-slopcore-title" }}
            action={
              <a href="/Pages/Personal/Slopcore/index.html" className="text-link">
                Open Slopcore <Icon name="arrow" size={17} />
              </a>
            }
          >
            Slopcore
          </SectionTitle>
          <PlaygroundSpotlights headingTag="h3" />
        </section>
      </AssembleReveal>
      <div className="home-lower home-feeds">
        <AssembleReveal id="notes">
          <div
            ref={eventsColumn}
            className={`home-events-column${eventsFit ? " fits-viewport" : ""}`}
          >
            <LawEvents effects={effects} theme={theme} />
          </div>
        </AssembleReveal>
        <AssembleReveal id="pocket-part">
          <div className="home-blog-column"><PocketPart effects={effects} /></div>
        </AssembleReveal>
      </div>
    </>
  );
}
