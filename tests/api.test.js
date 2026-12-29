// @ts-check

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import api from "../api/index.js";
import { calculateRank } from "../src/calculateRank.js";
import { renderStatsCard } from "../src/cards/stats.js";
import { renderError } from "../src/common/render.js";
import { CACHE_TTL, DURATIONS } from "../src/common/cache.js";

const svgHeaders = [
  ["Content-Type", "image/svg+xml"],
  ["X-Content-Type-Options", "nosniff"],
  [
    "Content-Security-Policy",
    "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
  ],
];

/**
 * @type {import("../src/fetchers/stats").StatsData}
 */
const stats = {
  name: "Jose Alvarez",
  totalStars: 100,
  totalCommits: 200,
  totalIssues: 300,
  totalPRs: 400,
  totalPRsMerged: 320,
  mergedPRsPercentage: 80,
  totalReviews: 50,
  totalDiscussionsStarted: 10,
  totalDiscussionsAnswered: 40,
  contributedTo: 50,
  rank: { level: "DEV", percentile: 0 },
};

stats.rank = calculateRank({
  all_commits: false,
  commits: stats.totalCommits,
  prs: stats.totalPRs,
  reviews: stats.totalReviews,
  issues: stats.totalIssues,
  repos: 1,
  stars: stats.totalStars,
  followers: 0,
});

const data_stats = {
  data: {
    user: {
      name: stats.name,
      repositoriesContributedTo: { totalCount: stats.contributedTo },
      commits: {
        totalCommitContributions: stats.totalCommits,
      },
      reviews: {
        totalPullRequestReviewContributions: stats.totalReviews,
      },
      pullRequests: { totalCount: stats.totalPRs },
      mergedPullRequests: { totalCount: stats.totalPRsMerged },
      openIssues: { totalCount: stats.totalIssues },
      closedIssues: { totalCount: 0 },
      followers: { totalCount: 0 },
      repositoryDiscussions: { totalCount: stats.totalDiscussionsStarted },
      repositoryDiscussionComments: {
        totalCount: stats.totalDiscussionsAnswered,
      },
      repositories: {
        totalCount: 1,
        items: [
          {
            name: "repo",
            isArchived: false,
            isFork: false,
            stargazerCount: 100,
          },
        ],
        pageInfo: {
          hasNextPage: false,
          endCursor: "cursor",
        },
      },
    },
  },
};

const error = {
  errors: [
    {
      type: "NOT_FOUND",
      path: ["user"],
      locations: [],
      message: "Could not fetch user",
    },
  ],
};

const mock = new MockAdapter(axios);

// @ts-ignore
const faker = (query, data) => {
  const req = {
    query: {
      username: "alvar3zjos3",
      ...query,
    },
  };
  const res = {
    setHeader: jest.fn(),
    send: jest.fn(),
  };
  mock.onPost("https://api.github.com/graphql").replyOnce(200, data);

  return { req, res };
};

beforeEach(() => {
  process.env.CACHE_SECONDS = undefined;
});

afterEach(() => {
  mock.reset();
});

describe("Prueba de /api/", () => {
  it("debe procesar la solicitud", async () => {
    const { req, res } = faker({}, data_stats);

    await api(req, res);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/svg+xml");
    expect(res.send).toHaveBeenCalledWith(
      renderStatsCard(stats, { ...req.query }),
    );
  });

  it("debe renderizar error card on error", async () => {
    const { req, res } = faker({}, error);

    await api(req, res);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/svg+xml");
    expect(res.send).toHaveBeenCalledWith(
      renderError({
        message: "Usuario no encontrado",
        secondaryMessage:
          "Asegúrate de que el nombre de usuario proporcionado no sea una organización",
      }),
    );
  });

  it("debe renderizar error card in same theme as requested card", async () => {
    const { req, res } = faker({ theme: "merko" }, error);

    await api(req, res);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/svg+xml");
    expect(res.send).toHaveBeenCalledWith(
      renderError({
        message: "Usuario no encontrado",
        secondaryMessage:
          "Asegúrate de que el nombre de usuario proporcionado no sea una organización",
        renderOptions: { theme: "merko" },
      }),
    );
  });

  it("debe obtener the query options", async () => {
    const { req, res } = faker(
      {
        username: "alvar3zjos3",
        hide: "issues,prs,contribs",
        show_icons: true,
        hide_border: true,
        line_height: 100,
        title_color: "fff",
        icon_color: "fff",
        text_color: "fff",
        bg_color: "fff",
      },
      data_stats,
    );

    await api(req, res);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/svg+xml");
    expect(res.send).toHaveBeenCalledWith(
      renderStatsCard(stats, {
        hide: ["issues", "prs", "contribs"],
        show_icons: true,
        hide_border: true,
        line_height: 100,
        title_color: "fff",
        icon_color: "fff",
        text_color: "fff",
        bg_color: "fff",
      }),
    );
  });

  it("debe tener proper cache", async () => {
    const { req, res } = faker({}, data_stats);

    await api(req, res);

    expect(res.setHeader.mock.calls).toEqual([
      ...svgHeaders,
      [
        "Cache-Control",
        `max-age=${CACHE_TTL.STATS_CARD.DEFAULT}, ` +
          `s-maxage=${CACHE_TTL.STATS_CARD.DEFAULT}, ` +
          `stale-while-revalidate=${DURATIONS.FIVE_MINUTES}`,
      ],
    ]);
  });

  it("debe establecer proper cache", async () => {
    const cache_seconds = DURATIONS.TWELVE_HOURS;
    const { req, res } = faker({ cache_seconds }, data_stats);
    await api(req, res);

    expect(res.setHeader.mock.calls).toEqual([
      ...svgHeaders,
      [
        "Cache-Control",
        `max-age=${cache_seconds}, ` +
          `s-maxage=${cache_seconds}, ` +
          `stale-while-revalidate=${DURATIONS.FIVE_MINUTES}`,
      ],
    ]);
  });

  it("evita almacenar errores en navegadores y cachés compartidas", async () => {
    const { req, res } = faker({}, error);
    await api(req, res);
    expect(res.setHeader).toHaveBeenLastCalledWith("Cache-Control", "no-store");
  });

  it("debe correctamente set cache using CACHE_SECONDS env variable", async () => {
    const cacheSeconds = "10000";
    process.env.CACHE_SECONDS = cacheSeconds;

    const { req, res } = faker({}, data_stats);
    await api(req, res);

    expect(res.setHeader.mock.calls).toEqual([
      ...svgHeaders,
      [
        "Cache-Control",
        `max-age=${cacheSeconds}, ` +
          `s-maxage=${cacheSeconds}, ` +
          `stale-while-revalidate=${DURATIONS.FIVE_MINUTES}`,
      ],
    ]);
  });

  it("debe desactivar cache when CACHE_SECONDS is set to 0", async () => {
    process.env.CACHE_SECONDS = "0";

    const { req, res } = faker({}, data_stats);
    await api(req, res);

    expect(res.setHeader.mock.calls).toEqual([
      ...svgHeaders,
      [
        "Cache-Control",
        "no-cache, no-store, must-revalidate, max-age=0, s-maxage=0",
      ],
      ["Pragma", "no-cache"],
      ["Expires", "0"],
    ]);
  });

  it("debe establecer proper cache with clamped values", async () => {
    {
      let { req, res } = faker({ cache_seconds: 200_000 }, data_stats);
      await api(req, res);

      expect(res.setHeader.mock.calls).toEqual([
        ...svgHeaders,
        [
          "Cache-Control",
          `max-age=${CACHE_TTL.STATS_CARD.MAX}, ` +
            `s-maxage=${CACHE_TTL.STATS_CARD.MAX}, ` +
            `stale-while-revalidate=${DURATIONS.FIVE_MINUTES}`,
        ],
      ]);
    }

    // note i'm using block scoped vars
    {
      let { req, res } = faker({ cache_seconds: 0 }, data_stats);
      await api(req, res);

      expect(res.setHeader.mock.calls).toEqual([
        ...svgHeaders,
        [
          "Cache-Control",
          `max-age=${CACHE_TTL.STATS_CARD.MIN}, ` +
            `s-maxage=${CACHE_TTL.STATS_CARD.MIN}, ` +
            `stale-while-revalidate=${DURATIONS.FIVE_MINUTES}`,
        ],
      ]);
    }

    {
      let { req, res } = faker({ cache_seconds: -10_000 }, data_stats);
      await api(req, res);

      expect(res.setHeader.mock.calls).toEqual([
        ...svgHeaders,
        [
          "Cache-Control",
          `max-age=${CACHE_TTL.STATS_CARD.MIN}, ` +
            `s-maxage=${CACHE_TTL.STATS_CARD.MIN}, ` +
            `stale-while-revalidate=${DURATIONS.FIVE_MINUTES}`,
        ],
      ]);
    }
  });

  it("debe permitir changing ring_color", async () => {
    const { req, res } = faker(
      {
        username: "alvar3zjos3",
        hide: "issues,prs,contribs",
        show_icons: true,
        hide_border: true,
        line_height: 100,
        title_color: "fff",
        ring_color: "0000ff",
        icon_color: "fff",
        text_color: "fff",
        bg_color: "fff",
      },
      data_stats,
    );

    await api(req, res);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/svg+xml");
    expect(res.send).toHaveBeenCalledWith(
      renderStatsCard(stats, {
        hide: ["issues", "prs", "contribs"],
        show_icons: true,
        hide_border: true,
        line_height: 100,
        title_color: "fff",
        ring_color: "0000ff",
        icon_color: "fff",
        text_color: "fff",
        bg_color: "fff",
      }),
    );
  });

  it("debe renderizar error card if username in blacklist", async () => {
    const { req, res } = faker({ username: "renovate-bot" }, data_stats);

    await api(req, res);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/svg+xml");
    expect(res.send).toHaveBeenCalledWith(
      renderError({
        message: "Este nombre de usuario está en la lista negra",
        secondaryMessage: "Por favor, despliega tu propia instancia",
        renderOptions: { show_repo_link: false },
      }),
    );
  });

  it("debe renderizar error card when wrong locale is provided", async () => {
    const { req, res } = faker({ locale: "chema" }, data_stats);

    await api(req, res);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/svg+xml");
    expect(res.send).toHaveBeenCalledWith(
      renderError({
        message: "Algo salió mal",
        secondaryMessage: "Lenguaje no encontrado",
      }),
    );
  });

  it("debe renderizar error card when include_all_commits true and upstream API fails", async () => {
    mock
      .onGet("https://api.github.com/search/commits?q=author:alvar3zjos3")
      .reply(200, { error: "Some test error message" });

    const { req, res } = faker(
      { username: "alvar3zjos3", include_all_commits: true },
      data_stats,
    );

    await api(req, res);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/svg+xml");
    expect(res.send).toHaveBeenCalledWith(
      renderError({
        message: "No se pudo obtener el total de confirmaciones.",
        secondaryMessage: "Por favor, intenta más tarde",
      }),
    );
    // Received SVG output should not contain string "https://tiny.one/readme-stats"
    expect(res.send.mock.calls[0][0]).not.toContain(
      "https://tiny.one/readme-stats",
    );
  });
});

describe("Métricas y selección de proyectos", () => {
  it.each([
    [{ include_repo: " Repo,REPO,otro " }, "1", "100"],
    [{ include_repo: "otro,repo", exclude_repo: " REPO " }, "0", "0"],
  ])(
    "muestra la selección sin cambiar los seguidores (%#)",
    async (filters, count, stars) => {
      const { req, res } = faker(
        { show: "followers,repositories", ...filters },
        data_stats,
      );
      await api(req, res);
      const svg = res.send.mock.calls[0][0];
      const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
      const metric = (id) =>
        doc.querySelector(`[data-testid="${id}"]`)?.textContent;
      expect(metric("followers")).toBe("0");
      expect(metric("repositories")).toBe(count);
      expect(metric("stars")).toBe(stars);
    },
  );
  it.each([
    { include_repo: "a,,b" },
    { exclude_repo: ".." },
    { include_repo: "org/proyecto" },
  ])(
    "rechaza nombres de proyecto inválidos antes de consumir cuota (%#)",
    async (filters) => {
      const { req, res } = faker(filters, data_stats);
      await api(req, res);
      expect(mock.history.post).toHaveLength(0);
      expect(res.setHeader).toHaveBeenCalledWith("Cache-Control", "no-store");
      expect(res.send).toHaveBeenCalledWith(
        expect.stringContaining('data-card-error="true"'),
      );
    },
  );
});
