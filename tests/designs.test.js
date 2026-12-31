import { expect, it } from "@jest/globals";
import {
  renderRepoCard,
  renderStatsCard,
  renderTopLanguages,
  renderWakatimeCard,
} from "../src/cards/index.js";
import { renderGistCard } from "../src/cards/gist.js";
import { validateSvg } from "../src/common/svg.js";
import { parseCardOptions, validOptions } from "../src/common/options.js";

const stats = {
  name: "Jose Alvarez",
  totalStars: 12345,
  totalCommits: 475,
  totalIssues: 0,
  totalPRs: 75,
  contributedTo: 2,
  totalFollowers: 1,
  totalRepositories: 6,
  rank: { level: "B", percentile: 50 },
};
const names = ["stars", "commits", "prs", "issues", "contribs"];
const languages = Object.fromEntries(
  ["JavaScript", "CSS", "Python", "PHP", "C++", "Rust", "HTML"].map(
    (name, i) => [name, { size: 100 - i, name, color: "#0077cc" }],
  ),
);
const activity = {
  languages: Object.keys(languages).map((name) => ({
    name,
    hours: 15,
    minutes: 48,
    text: "15 hrs 48 mins",
    percent: 10,
  })),
};
const repo = {
  name: "dev-readme-stats",
  nameWithOwner: "alvar3zjos3/dev-readme-stats",
  starCount: 3,
  forkCount: 1,
  primaryLanguage: { name: "JS", color: "url(https://invalid)" },
  description: "Un & dos <script> 🔒 " + "文".repeat(200),
};
const gist = { ...repo, language: "JavaScript", starsCount: 1, forksCount: 0 };
const examples = [
  ["stats", "panel", renderStatsCard, stats],
  ["stats", "portada", renderStatsCard, stats],
  ["pin", "ficha", renderRepoCard, repo],
  ["gist", "editor", renderGistCard, gist],
  ["top-langs", "atlas", renderTopLanguages, languages],
  ["wakatime", "ciclos", renderWakatimeCard, activity],
];

it.each(examples)(
  "%s admite %s con y sin movimiento",
  (card, layout, render, data) => {
    expect(validOptions(card, { layout, disable_animations: "false" })).toBe(
      true,
    );
    expect(validOptions(card, { layout: "inexistente" })).toBe(false);
    const options = {
      layout,
      theme: "dracula",
      hide_border: true,
      custom_title: "<ScRiPt> & 🔐",
      bg_color: "45,123456,000000",
    };
    const animated = render(data, options);
    validateSvg(animated);
    expect(animated).toContain(`data-layout="${layout}"`);
    expect(animated).toContain('stroke-opacity="0"');
    expect(animated).toContain("prefers-reduced-motion: no-preference");
    expect(animated).toContain('aria-describedby="descId"');
    const xml = new DOMParser().parseFromString(animated, "image/svg+xml");
    expect(xml.documentElement.localName).toBe("svg");
    expect(
      Array.from(xml.getElementsByTagName("*"), (node) =>
        node.localName.toLowerCase(),
      ),
    ).not.toContain("script");
    if (card !== "pin" && card !== "gist") {
      expect(xml.getElementById("titleId").textContent).toEqual(
        options.custom_title,
      );
    }
    expect(animated).not.toContain("https://invalid");
    const still = render(data, { ...options, disable_animations: true });
    validateSvg(still);
    expect(still).not.toMatch(/@keyframes|animation:/);
    const content = (svg) => svg.replace(/<style>[\s\S]*?<\/style>/, "");
    expect(content(still)).toEqual(content(animated));
  },
);

it.each(["stats", "pin", "gist"])(
  "conserva enlaces web de %s con un layout desconocido",
  (card) => {
    expect(parseCardOptions(card, { layout: "legacy" }, false)).toEqual({});
  },
);
it.each(["panel", "portada"])(
  "%s conserva métricas, rango y opciones de visibilidad",
  (layout) => {
    const svg = renderStatsCard(stats, {
      layout,
      show: ["followers", "repositories"],
      hide: ["issues"],
      rank_icon: "percentile",
      number_format: "long",
      show_icons: false,
      line_height: 28,
      card_width: 300,
      text_bold: false,
    });
    expect(svg).toContain('data-testid="stars">12345');
    expect(svg).toContain('data-testid="followers">1');
    expect(svg).toContain('data-testid="repositories">6');
    expect(svg).toContain("50.0%");
    expect(svg).not.toMatch(/data-testid="issues"|class="symbol"/);
    expect(renderStatsCard(stats, { layout, hide: names })).toContain(
      'data-testid="rank-circle"',
    );
    expect(
      renderStatsCard(stats, { layout, hide_title: true, rank_icon: "github" }),
    ).toContain("github-rank-icon");
    const onlyStars = renderStatsCard(stats, {
      layout,
      hide_rank: true,
      hide_title: true,
      hide: names.slice(1),
    });
    expect(onlyStars).not.toMatch(/data-testid="(header|rank-circle)"/);
    expect(onlyStars).toContain("12.3k");
  },
);
it("Atlas conserva los lenguajes pequeños y recalcula al ocultar", () => {
  const data = { ...languages, SQL: { name: "SQL", color: null, size: 1 } };
  const svg = renderTopLanguages(data, {
    layout: "atlas",
    langs_count: 8,
    stats_format: "bytes",
    hide: ["PHP"],
  });
  validateSvg(svg);
  expect(svg).toContain("SQL 1.0 B");
  expect(svg).not.toContain("PHP");
  expect(
    renderTopLanguages(data, {
      layout: "atlas",
      hide_progress: true,
      hide_title: true,
      card_width: 410,
    }),
  ).not.toMatch(/class="unfold"|%<\/text>/);
  expect(renderTopLanguages({}, { layout: "atlas" })).toContain('id="descId"');
});
it("Ciclos agrupa las esferas y respeta la selección, el tiempo y los estados vacíos", () => {
  const svg = renderWakatimeCard(activity, { layout: "ciclos" });
  expect(svg.match(/class="trace"/g)).toHaveLength(7);
  expect(svg).toContain("15 h 48 min");
  const percent = renderWakatimeCard(activity, {
    layout: "ciclos",
    display_format: "percent",
    langs_count: 2,
    hide_progress: true,
    line_height: 32,
  });
  expect(percent).toContain("50.00 %");
  expect(percent).not.toContain("<circle");
  const idle = renderWakatimeCard({}, { layout: "ciclos" });
  validateSvg(idle);
  expect(idle).toContain('id="descId"');
});
it("Ficha conserva el estado y Editor escapa líneas sin espacios", () => {
  for (const flag of ["isTemplate", "isArchived"]) {
    const svg = renderRepoCard(
      { ...repo, [flag]: true, primaryLanguage: null },
      { layout: "ficha", show_owner: true, description_lines_count: 1 },
    );
    validateSvg(svg);
    expect(svg).toContain("alvar3zjos3/dev-readme-stats");
    expect(svg).toMatch(/Plantilla|Archivado/i);
  }
  const svg = renderGistCard(
    { ...gist, description: "<&".repeat(650) },
    { layout: "editor", show_owner: true, locale: "en" },
  );
  validateSvg(svg);
  expect(svg).toContain("1 stars");
  expect(renderGistCard(gist, { disable_animations: true })).toContain(
    "animation-duration: 0s",
  );
});

it("respeta el movimiento reducido en los diseños clásicos sin ocultar cifras", () => {
  const previous = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = "production";
    const svg = renderStatsCard(stats);
    expect(svg).toContain("@media (prefers-reduced-motion: reduce)");
    expect(svg).toContain("animation-duration: 0s !important");
    expect(svg).toContain("animation-delay: 0s !important");
  } finally {
    process.env.NODE_ENV = previous;
  }
});
it("indica el periodo anual de WakaTime en el nuevo diseño", () => {
  const svg = renderWakatimeCard(
    { ...activity, range: "last_year" },
    { layout: "ciclos", locale: "en" },
  );
  expect(svg).toContain("last 12 months");
});

it.each(examples)(
  "personaliza tipografía en %s con %s",
  (card, layout, render, data) => {
    for (const font of ["sans", "serif", "mono"]) {
      const svg = render(data, { font, layout });
      expect(svg).toContain(" !important}");
      expect(svg).toContain(
        {
          sans: "Arial,Helvetica",
          serif: "Georgia,",
          mono: "'Liberation Mono'",
        }[font],
      );
      validateSvg(svg);
    }
    expect(validOptions(card, { font: "url(x)" })).toBe(false);
  },
);
it.each([
  { columns: 1 },
  { layout: "panel", columns: 0 },
  { layout: "panel", columns: 4 },
  { layout: "panel", columns: 1.5 },
  { layout: "normal", columns: 2 },
  { order: "prs,prs" },
  { order: "toString" },
  { order: "prs," },
  { icon_style: "<svg>" },
  { font: "constructor" },
])("rechaza opciones de estilo incompatibles %o", (input) => {
  expect(parseCardOptions("stats", input, false)).toBeNull();
});
it.each(["panel", "normal", "portada"])(
  "ordena las métricas visibles y conserva el valor de cada una en %s",
  (layout) => {
    const options = parseCardOptions(
      "stats",
      {
        layout,
        order: "followers,issues,prs",
        show: "followers",
        hide: "issues",
        icon_style: "badge",
        icon_color: "badeaa",
        font: "mono",
      },
      true,
    );
    const svg = renderStatsCard(stats, options);
    validateSvg(svg);
    expect(svg.indexOf('data-testid="followers"')).toBeLessThan(
      svg.indexOf('data-testid="prs"'),
    );
    expect(svg).toContain('data-testid="followers"');
    expect(svg).not.toContain('data-testid="issues"');
    expect(svg).toContain('data-icon="badge"');
    expect(svg).toContain('stroke="#badeaa"');
    expect(
      renderStatsCard(stats, { ...options, show_icons: false }),
    ).not.toContain("data-icon=");
  },
);
it("adapta las dimensiones del panel y cubre los doce símbolos", () => {
  const data = {
    ...stats,
    totalReviews: 3,
    totalPRsMerged: 8,
    mergedPRsPercentage: 50,
    totalDiscussionsStarted: 1,
    totalDiscussionsAnswered: 2,
  };
  const show = [
    "reviews",
    "followers",
    "repositories",
    "discussions_started",
    "discussions_answered",
    "prs_merged",
    "prs_merged_percentage",
  ];
  const heights = [1, 2, 3].map((columns) => {
    const svg = renderStatsCard(data, {
      layout: "panel",
      columns,
      show,
      icon_style: "line",
    });
    validateSvg(svg);
    expect(svg.match(/data-icon="line"/g)).toHaveLength(12);
    return Number(svg.match(/height="(\d+)"/)[1]);
  });
  expect(heights[0]).toBeGreaterThan(heights[1]);
  expect(heights[1]).toBeGreaterThan(heights[2]);
});
