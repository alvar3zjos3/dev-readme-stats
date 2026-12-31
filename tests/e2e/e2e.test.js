import { afterAll, beforeAll, describe, expect, test } from "@jest/globals";
import { once } from "node:events";
import { app } from "../../express.js";
import MockAdapter from "axios-mock-adapter";
import { calculateRank } from "../../src/calculateRank.js";
import axios from "axios";
import { renderGistCard } from "../../src/cards/gist.js";
import { renderRepoCard } from "../../src/cards/repo.js";
import { renderStatsCard } from "../../src/cards/stats.js";
import { renderTopLanguages } from "../../src/cards/top-languages.js";
import { renderWakatimeCard } from "../../src/cards/wakatime.js";

import { validateSvg } from "../../src/common/svg.js";
import { availableLocales } from "../../src/translations.js";
import metadata from "../../package.json" with { type: "json" };
import { themes } from "../../themes/index.js";

const REPO = "curly-fiesta";
const USER = "catelinemnemosyne";
const STATS_CARD_USER = "e2eninja";
const GIST_ID = "372cef55fd897b31909fdeb3a7262758";

const STATS_DATA = {
  name: "CodeNinja",
  totalPRs: 1,
  totalReviews: 0,
  totalCommits: 3,
  totalIssues: 1,
  totalStars: 1,
  contributedTo: 0,
  rank: calculateRank({
    all_commits: true,
    commits: 3,
    prs: 1,
    issues: 1,
    reviews: 0,
    repos: 1,
    stars: 1,
    followers: 0,
  }),
};

const LANGS_DATA = {
  HTML: {
    color: "#e34c26",
    name: "HTML",
    size: 1721,
  },
  CSS: {
    color: "#663399",
    name: "CSS",
    size: 930,
  },
  JavaScript: {
    color: "#f1e05a",
    name: "JavaScript",
    size: 1912,
  },
};

const WAKATIME_DATA = {
  languages: [],
  human_readable_range: "last week",
  is_already_updating: false,
  is_coding_activity_visible: true,
  is_including_today: false,
  is_other_usage_visible: false,
  is_stuck: false,
  is_up_to_date: false,
  is_up_to_date_pending_future: false,
  percent_calculated: 0,
  range: "all_time",
  status: "ok",
  timeout: 15,
  username: USER,
  writes_only: false,
};

const REPOSITORY_DATA = {
  name: REPO,
  nameWithOwner: `${USER}/${REPO}`,
  isPrivate: false,
  isArchived: false,
  isTemplate: false,
  stargazerCount: 1,
  description: "Simple cra test repo.",
  primaryLanguage: {
    color: "#f1e05a",
    id: "MDg6TGFuZ3VhZ2UxNDA=",
    name: "JavaScript",
  },
  forkCount: 0,
  starCount: 1,
};

/**
 * @typedef {import("../../src/fetchers/types").GistData} GistData Gist data type.
 */

/**
 * @type {GistData}
 */
const GIST_DATA = {
  name: "link.txt",
  nameWithOwner: "qwerty541/link.txt",
  description:
    "Trying to access this path on Windows 10 ver. 1803+ will breaks NTFS",
  language: "Text",
  starsCount: 1,
  forksCount: 0,
};

test("valida en memoria las cinco tarjetas con cada tema del catálogo", () => {
  for (const theme of Object.keys(themes)) {
    validateSvg(renderStatsCard(STATS_DATA, { theme }));
    validateSvg(renderRepoCard(REPOSITORY_DATA, { theme }));
    validateSvg(renderTopLanguages(LANGS_DATA, { theme }));
    validateSvg(renderWakatimeCard(WAKATIME_DATA, { theme }));
    validateSvg(renderGistCard(GIST_DATA, { theme }));
  }
}, 30000);

const cases = [
  [
    "stats",
    `/api?username=${STATS_CARD_USER}&include_all_commits=true`,
    () => renderStatsCard(STATS_DATA, { include_all_commits: true }),
  ],
  [
    "top-langs",
    `/api/top-langs/?username=${USER}`,
    () => renderTopLanguages(LANGS_DATA),
  ],
  [
    "wakatime",
    `/api/wakatime?username=${USER}`,
    () => renderWakatimeCard(WAKATIME_DATA, { theme: "dark" }),
  ],
  [
    "pin",
    `/api/pin/?username=${USER}&repo=${REPO}`,
    () => renderRepoCard(REPOSITORY_DATA),
  ],
  ["gist", `/api/gist?id=${GIST_ID}`, () => renderGistCard(GIST_DATA)],
];

const designs = [
  ["stats", "panel"],
  ["stats", "portada"],
  ["top-langs", "atlas"],
  ["wakatime", "ciclos"],
  ["pin", "ficha"],
  ["gist", "editor"],
].map(([card, layout]) => [
  layout,
  cases.find(([name]) => name === card)[1] + "&layout=" + layout,
]);
const requestSvg = async (base, route) => {
  const response = await fetch(new URL(route, base), {
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toMatch(/^image\/svg\+xml/);
  return response;
};
const requestCard = async (base, route) => {
  const response = await requestSvg(base, route);
  const svg = await response.text();
  expect(svg).toContain('data-testid="main-card-body"');
  expect(svg).not.toContain("data-card-error");
  expect(svg).toContain('aria-labelledby="titleId"');
  expect(svg).toMatch(/<title id="titleId">[^<]+<\/title>/);
  if (svg.includes('aria-describedby="descId"')) {
    expect(svg).toMatch(/<desc id="descId">[^<]+<\/desc>/);
  }
  return svg;
};

const checkComposition = async (base, username) => {
  const svg = await requestCard(
    base,
    "/api?username=" +
      username +
      "&layout=panel&font=serif&icon_style=line&columns=3&order=prs,commits&theme=github_dark&icon_color=ff7341",
  );
  validateSvg(svg);
  expect(svg).toContain("font-family:Georgia,");
  expect(svg).toContain('data-icon="line"');
  expect(svg).toContain('stroke="#ff7341"');
  expect(svg).toContain('data-testid="prs"');
  expect(svg.indexOf('data-testid="prs"')).toBeLessThan(
    svg.indexOf('data-testid="commits"'),
  );
};
const checkEditor = async (base) => {
  const request = async (path) => {
    const response = await fetch(new URL(path, base), {
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    expect(response.status).toBe(200);
    return response;
  };
  for (const path of ["/", "/index.html"]) {
    const page = await request(path);
    expect(page.headers.get("content-security-policy")).toContain(
      "frame-ancestors 'none'",
    );
    expect(page.headers.get("referrer-policy")).toBe("no-referrer");
    expect(page.headers.get("x-content-type-options")).toBe("nosniff");
    const html = await page.text();
    expect(html).toContain("Editor de tarjetas");
    expect(html).toContain('src="/app.js"');
  }
  const data = await (await request("/catalog.json")).json();
  expect(data).toEqual({
    version: metadata.version,
    locales: availableLocales,
    themes,
  });
  await Promise.all(
    [
      "/app.js",
      "/src/history/period.js",
      "/model.js",
      "/studio.js",
      "/style.css",
      "/ramas.svg",
    ].map(async (path) => {
      const asset = await request(path);
      expect(asset.headers.get("content-type")).toMatch(
        /javascript|text\/css|image\/svg\+xml/,
      );
      expect((await asset.text()).length).toBeGreaterThan(500);
    }),
  );
};

const checkErrorHeaders = async (base) => {
  const response = await fetch(
    new URL("/api?username=alvar3zjos3&card_width=NaN", base),
    {
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    },
  );
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toMatch(/^image\/svg\+xml/);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  expect(response.headers.get("content-security-policy")).toContain(
    "default-src 'none'",
  );
  expect(await response.text()).toContain('data-card-error="true"');
};

describe("Express y motor SVG por HTTP", () => {
  let server;
  let base;
  let mock;
  beforeAll(async () => {
    mock = new MockAdapter(axios, { onNoMatch: "throwException" });
    const count = (totalCount) => ({ totalCount });
    mock.onPost("https://api.github.com/graphql").reply((config) => {
      const { query } = JSON.parse(config.data);
      let data;
      if (query.includes("query History(")) {
        const row = (commits) => ({
          totals: { commits, prs: 3, reviews: 2, issues: 0 },
        });
        data = { current: row(4), reference: row(2) };
      } else if (query.includes("rateLimit")) {
        data = { rateLimit: { remaining: 20 } };
      } else if (query.includes("query gistInfo")) {
        data = {
          viewer: {
            gist: {
              isPublic: true,
              owner: { login: GIST_DATA.nameWithOwner.split("/")[0] },
              description: GIST_DATA.description,
              stargazerCount: GIST_DATA.starsCount,
              forks: count(GIST_DATA.forksCount),
              files: [
                {
                  name: GIST_DATA.name,
                  language: { name: GIST_DATA.language },
                  size: 10,
                },
              ],
            },
          },
        };
      } else if (query.includes("query getRepo")) {
        data = { repository: REPOSITORY_DATA };
      } else if (query.includes("totalCommitContributions")) {
        data = {
          user: {
            name: STATS_DATA.name,
            commits: { totalCommitContributions: 3 },
            reviews: { totalPullRequestReviewContributions: 0 },
            repositoriesContributedTo: count(0),
            followers: count(0),
            openIssues: count(1),
            closedIssues: count(0),
            pullRequests: count(1),
            repositories: {
              totalCount: 1,
              items: [
                {
                  name: REPO,
                  isArchived: false,
                  isFork: false,
                  stargazerCount: 1,
                },
              ],
              pageInfo: { hasNextPage: false },
            },
          },
        };
      } else {
        const edges = Object.values(LANGS_DATA).map(({ size, ...node }) => ({
          size,
          node,
        }));
        data = {
          user: {
            repositories: {
              pageInfo: { hasNextPage: false, endCursor: null },
              totalCount: 1,
              items: [
                {
                  name: REPO,
                  isArchived: false,
                  isFork: false,
                  stargazerCount: 1,
                  languages: {
                    pageInfo: { hasNextPage: false, endCursor: null },
                    totalCount: edges.length,
                    items: edges,
                  },
                },
              ],
            },
          },
        };
      }
      return [200, { data }];
    });
    mock
      .onGet(
        `https://api.github.com/search/commits?q=author:${STATS_CARD_USER}`,
      )
      .reply(200, { total_count: 3 });
    mock
      .onGet(
        `https://wakatime.com/api/v1/users/${USER}/stats?is_including_today=true`,
      )
      .reply(200, { data: WAKATIME_DATA });
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    base = `http://127.0.0.1:${server.address().port}`;
  });
  afterAll(async () => {
    mock.restore();
    await new Promise((resolve) => server.close(resolve));
  });
  test("sirve el editor compilado y su catálogo, sin exponer los archivos del servidor", async () => {
    await checkEditor(base);
    expect((await fetch(new URL("/package.json", base))).status).toBe(404);
  });
  test("compone el panel por HTTP", () =>
    checkComposition(base, STATS_CARD_USER));
  test("compara dos días a ambos lados de febrero bisiesto", async () => {
    const svg = await requestCard(
      base,
      "/api/history?username=dev&days=1&end_date=2024-03-01",
    );
    expect(svg).toContain(">+2</text>");
    expect(svg).toContain("2024-02-29");
    validateSvg(svg);
  });
  test("protege las tarjetas de error antes de consultar al proveedor", () =>
    checkErrorHeaders(base));
  test.each(cases)(
    "%s revalida el SVG y distingue los cambios de tema",
    async (name, route) => {
      const url = new URL(route, base);
      const first = await fetch(url);
      const tag = first.headers.get("etag");
      expect(tag).toMatch(/^W\/"[A-Za-z0-9_-]{43}"$/);
      const ttl = ["stats", "wakatime"].includes(name) ? 21600 : 86400;
      expect(first.headers.get("cache-control")).toBe(
        `max-age=${ttl}, s-maxage=${ttl}, stale-while-revalidate=300`,
      );
      const original = await first.text();
      const headers = { "If-None-Match": `"anterior", ${tag.slice(2)}` };
      const unchanged = await fetch(url, { headers });
      expect(unchanged.status).toBe(304);
      expect(unchanged.headers.get("etag")).toBe(tag);
      expect(unchanged.headers.get("cache-control")).toBe(
        first.headers.get("cache-control"),
      );
      expect(await unchanged.text()).toBe("");
      const head = await fetch(url, {
        method: "HEAD",
        headers: { "If-None-Match": tag },
      });
      expect(head.status).toBe(304);
      expect(await head.text()).toBe("");
      url.searchParams.set("theme", "radical");
      const updated = await fetch(url, { headers });
      expect(updated.status).toBe(200);
      expect(updated.headers.get("etag")).not.toBe(tag);
      expect(await updated.text()).not.toBe(original);
    },
  );
  test("una estrella nueva cambia la etiqueta de la misma URL", async () => {
    const url = new URL(cases[3][1], base);
    const first = await fetch(url);
    const original = await first.text();
    const previous = REPOSITORY_DATA.stargazerCount;
    try {
      REPOSITORY_DATA.stargazerCount++;
      const updated = await fetch(url, {
        headers: { "If-None-Match": first.headers.get("etag") },
      });
      expect(updated.status).toBe(200);
      expect(updated.headers.get("etag")).not.toBe(first.headers.get("etag"));
      expect(await updated.text()).not.toBe(original);
    } finally {
      REPOSITORY_DATA.stargazerCount = previous;
    }
  });
  test("el comodín solo valida imágenes correctas con caché", async () => {
    const headers = { "If-None-Match": "*" };
    const url = new URL(cases[0][1], base);
    expect((await fetch(url, { headers })).status).toBe(304);
    const error = await fetch(url + "&locale=invalido", { headers });
    expect(error.status).toBe(200);
    expect(error.headers.has("etag")).toBe(false);
    expect(await error.text()).toContain('data-card-error="true"');
    const before = process.env.CACHE_SECONDS;
    try {
      process.env.CACHE_SECONDS = "0";
      const result = await fetch(url, { headers });
      expect(result.status).toBe(200);
      expect(result.headers.get("cache-control")).toContain("no-store");
      expect(result.headers.has("etag")).toBe(false);
      validateSvg(await result.text());
    } finally {
      if (before === undefined) {
        delete process.env.CACHE_SECONDS;
      } else {
        process.env.CACHE_SECONDS = before;
      }
    }
  });
  test("muestra seguidores y repositorios filtrados sin alterar los totales de cuenta", async () => {
    const route =
      "/api?username=" +
      STATS_CARD_USER +
      "&show=followers,repositories&include_repo=CURLY-FIESTA&exclude_archived=true&exclude_forks=true";
    const original = await requestCard(base, route);
    validateSvg(original);
    expect(original).toMatch(/Seguidores[^<]*0/);
    expect(original).toMatch(/Repositorios[^<]*1/);
    const filtered = await requestCard(base, route + "&min_stars=2");
    expect(filtered).toMatch(/Repositorios[^<]*0/);
    expect(filtered).toMatch(/Seguidores[^<]*0/);
    const en = await requestCard(base, route + "&locale=en");
    expect(en).toContain("Followers");
    expect(en).toContain("Repositories");
  });
  test("Express publica la disponibilidad agregada del servicio", async () => {
    const response = await fetch(new URL("/api/status/up?type=json", base));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ up: true });
  });
  test.each(cases)(
    "%s admite un fondo degradado y reserva el texto para colores sólidos",
    async (_, route) => {
      const svg = await requestCard(
        base,
        route + "&bg_color=45,112233,445566&title_color=45,fff,aaa&locale=ES",
      );
      expect(svg).toContain("<linearGradient");
      validateSvg(svg);
    },
  );
  test.each(cases)(
    "%s conserva el SVG de error si el color del título es un degradado",
    async (_, route) => {
      const res = await fetch(
        new URL(route + "&locale=invalido&title_color=45,fff,aaa", base),
      );
      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toContain("no-store");
      expect(await res.text()).toContain('data-card-error="true"');
    },
  );
  test("rechaza entradas duplicadas o incompatibles antes de enviar peticiones externas", async () => {
    const before = mock.history.post.length;
    for (const params of [
      "username=x&username=y",
      "username=x&commits_year=2020&include_all_commits=true",
      "username=x&card_width=NaN",
      "username=x&include_repo=a,,b",
      "username=x&include_repo=../ruta",
      "username=x&min_stars=-1",
      "username=x&min_stars=1.5",
      "username=x&exclude_archived=2",
      "username=x&cache_seconds=86400seg",
    ]) {
      const res = await fetch(`${base}/api?${params}`);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.text()).toContain("data-card-error");
    }
    expect(mock.history.post).toHaveLength(before);
  });
  test.each(designs)(
    "sirve %s sin depender de JavaScript",
    async (layout, route) => {
      const svg = await requestCard(base, route + "&disable_animations=true");
      validateSvg(svg);
      expect(svg).toContain(`data-layout="${layout}"`);
      expect(svg).not.toContain("@keyframes");
    },
  );
  test("atiende 50 consultas simultáneas sin cruzar datos", async () => {
    await Promise.all(
      Array.from({ length: 50 }, async (_, i) => {
        const [, route, expected] = cases[i % cases.length];
        expect(await requestCard(base, route)).toEqual(expected());
      }),
    );
  }, 20000);
  test.each(cases)(
    "%s mantiene el mismo SVG con español implícito y explícito",
    async (_, route) => {
      const implicit = await requestCard(base, route);
      expect(await requestCard(base, route + "&locale=es")).toBe(implicit);
    },
  );
  test("permite cambiar a inglés sin modificar el idioma por defecto", async () => {
    const route = `/api?username=${STATS_CARD_USER}&theme=radical`;
    const english = await requestCard(base, route + "&locale=en");
    expect(english).toContain("GitHub Stats");
    const spanish = await requestCard(base, route);
    expect(spanish).toContain("de GitHub de CodeNinja");
  });
  test.each(cases)(
    "%s devuelve el SVG esperado",
    async (_, route, expected) => {
      expect(await requestCard(base, route)).toEqual(expected());
    },
  );
});

if (process.env.VERCEL_PREVIEW_URL) {
  const preview = new URL(process.env.VERCEL_PREVIEW_URL);
  if (preview.protocol !== "https:" || preview.username || preview.password) {
    throw new Error("Se requiere una URL HTTPS sin credenciales.");
  }
  test(
    "despliegue del editor y su catálogo",
    () => checkEditor(preview),
    30000,
  );
  test(
    "despliegue de las cabeceras de seguridad",
    () => checkErrorHeaders(preview),
    15000,
  );
  test(
    "compone el panel en el despliegue",
    () => checkComposition(preview, "alvar3zjos3"),
    15000,
  );
  test.each(["tendencia", "barras"])(
    "despliegue del informe %s",
    async (layout) => {
      const route =
        "/api/history?username=alvar3zjos3&days=30&layout=" + layout;
      const svg = await requestCard(preview, route);
      validateSvg(svg);
      expect(svg).toContain('data-layout="' + layout + '"');
      for (const key of ["commits", "prs", "reviews", "issues"]) {
        expect(svg).toContain(`data-testid="current-${key}"`);
        expect(svg).toContain(`data-testid="reference-${key}"`);
      }
      expect(svg).toContain("Periodo anterior");
    },
    15000,
  );
  test("la referencia respeta los mismos permisos que la cuenta principal", async () => {
    const route =
      "/api/history?username=alvar3zjos3&days=30&layout=barras&compare_user=octocat";
    const peer = await requestSvg(
      preview,
      "/api/history?username=octocat&days=30",
    );
    const xml = await peer.text();
    const denied = "Este nombre de usuario no est&#225; en la lista blanca";
    if (xml.includes(denied)) {
      for (const response of [peer, await requestSvg(preview, route)]) {
        expect(response.headers.get("cache-control")).toContain("no-store");
        const body = response === peer ? xml : await response.text();
        expect(body).toContain('data-card-error="true"');
        expect(body).toContain(denied);
        expect(body).not.toContain('data-testid="main-card-body"');
      }
    } else {
      validateSvg(xml);
      const svg = await requestCard(preview, route);
      validateSvg(svg);
      expect(svg).toContain("@octocat");
      expect(svg).toContain('data-testid="reference-reviews"');
    }
  }, 30000);
  test.each(designs)(
    "despliegue del diseño %s",
    async (layout, route) => {
      const svg = await requestCard(
        preview,
        route
          .replace(USER, "alvar3zjos3")
          .replace(REPO, "dev-readme-stats")
          .replace(STATS_CARD_USER, "alvar3zjos3"),
      );
      validateSvg(svg);
      expect(svg).toContain(`data-layout="${layout}"`);
    },
    15000,
  );
  // Las métricas en vivo varían. Validar formato, tipo y ausencia de errores.
  test.each(cases)(
    "despliegue de %s",
    async (name, route) => {
      const publicRoute = route
        .replace(USER, "alvar3zjos3")
        .replace(REPO, "dev-readme-stats")
        .replace(STATS_CARD_USER, "alvar3zjos3");
      await requestCard(preview, publicRoute);
    },
    15000,
  );
}
