import { useContext, useMemo } from "react";
import BranchedMenu from "../vendor/BranchedMenu.jsx";
import Icon from "./Icon.jsx";
import { newTabLink } from "./UI.jsx";
import { groupOf, resources, projectHref } from "../content.js";
import { useBotanical } from "../botanical/siteStyle.js";
import { LinkBaseContext, resolveHref } from "../links.js";

const EMPTY_PAGES = [];
const UCPEA_ROOT = "Pages/Work/UCPEA/";
const contractLabels = [
  ["UCPEAContract.html", "Current Contract"],
  ["UCPEA_Contract_History.html", "Contract History"],
  ["UCPEA_Contract_Comparison.html", "Contract Comparison"],
];
function ucpeaLinks(pages, link) {
  const scoped = pages.filter((page) => page.path.startsWith(UCPEA_ROOT));
  const dashboard = scoped.find(
    (page) => page.path === `${UCPEA_ROOT}index.html`,
  );
  const contracts = contractLabels.flatMap(([path, label]) => {
    const page = scoped.find((page) => page.path === `${UCPEA_ROOT}${path}`);
    return page ? [link(page, label)] : [];
  });
  const extra = scoped
    .filter(
      (page) =>
        page !== dashboard &&
        !contractLabels.some(([path]) => page.path === `${UCPEA_ROOT}${path}`),
    )
    .sort((a, b) => a.title.localeCompare(b.title))
    .map((page) => ({ ...link(page), icon: <Icon name="book" size={16} /> }));
  return dashboard
    ? [
        {
          ...link(dashboard),
          icon: <Icon name="book" size={16} />,
          children: contracts,
        },
        ...extra,
      ]
    : [...contracts, ...extra];
}

export default function ExploreMenu({ effects = true, pages = EMPTY_PAGES }) {
  const botanical = useBotanical();
  const base = useContext(LinkBaseContext);
  const items = useMemo(() => {
    const projectLink = (page, label = page.title) => ({
      value: page.path,
      label,
      href: resolveHref(projectHref(page), base),
      ...newTabLink,
    });
    const projectList = (entries, icon) => entries
      .sort((a, b) => a.title.localeCompare(b.title))
      .map((page) => ({ ...projectLink(page), icon: <Icon name={icon} size={16} /> }));
    const projectUrls = new Set(pages.map(projectHref));
    return [
      {
        label: "Work projects",
        rowHeight: 64,
        children: projectList(
          pages.filter((page) => groupOf(page) !== "For Fun" && !page.path.startsWith(UCPEA_ROOT)),
          "code",
        ),
      },
      {
        label: "UCPEA",
        rowHeight: 64,
        children: [
          ...ucpeaLinks(pages, projectLink),
          {
            value: "union-site",
            label: "UCPEA website",
            href: "https://ucpea.ct.aft.org/",
            ...newTabLink,
            icon: <Icon name="external" size={16} />,
          },
        ],
      },
      {
        label: "For fun",
        rowHeight: 64,
        children: projectList(pages.filter((page) => groupOf(page) === "For Fun"), "projects"),
      },
      {
        label: "UConn resources",
        children: resources.filter(([, url]) => !projectUrls.has(url)).map(([label, url]) => ({
          value: url,
          label,
          href: url,
          ...newTabLink,
          icon: <Icon name="external" size={16} />,
        })),
      },
    ];
  }, [pages, base]);
  return (
    <BranchedMenu
      items={items}
      defaultOpen={[]}
      activeValue=""
      color="var(--ink)"
      accentColor="var(--orange)"
      lineColor="var(--branch-line)"
      width={260}
      rowHeight={44}
      fontSize={12}
      indent={28}
      trunk={8}
      radius={8}
      drawDuration={effects ? 420 : 0}
      foldDuration={effects ? 300 : 0}
      leaves={botanical}
    />
  );
}
