import { afterEach, beforeEach, describe, expect, it } from "@jest/globals";
import "@testing-library/jest-dom";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import { calculateRank } from "../src/calculateRank.js";
import { fetchStats } from "../src/fetchers/stats.js";

// Test parameters.
const data_stats = {
  data: {
    user: {
      name: "Jose Alvarez",
      repositoriesContributedTo: { totalCount: 61 },
      commits: {
        totalCommitContributions: 100,
      },
      reviews: {
        totalPullRequestReviewContributions: 50,
      },
      pullRequests: { totalCount: 300 },
      mergedPullRequests: { totalCount: 240 },
      openIssues: { totalCount: 100 },
      closedIssues: { totalCount: 100 },
      followers: { totalCount: 100 },
      repositoryDiscussions: { totalCount: 10 },
      repositoryDiscussionComments: { totalCount: 40 },
      repositories: {
        totalCount: 3,
        items: [
          {
            isArchived: false,
            isFork: false,
            name: "test-repo-1",
            stargazerCount: 100,
          },
          {
            isArchived: false,
            isFork: false,
            name: "test-repo-2",
            stargazerCount: 100,
          },
          {
            isArchived: false,
            isFork: false,
            name: "test-repo-3",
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

const data_year2003 = JSON.parse(JSON.stringify(data_stats));
data_year2003.data.user.commits.totalCommitContributions = 428;

const data_without_pull_requests = {
  data: {
    user: {
      ...data_stats.data.user,
      pullRequests: { totalCount: 0 },
      mergedPullRequests: { totalCount: 0 },
    },
  },
};

const data_repo = {
  data: {
    user: {
      repositories: {
        totalCount: 5,
        items: [
          {
            isArchived: false,
            isFork: false,
            name: "test-repo-4",
            stargazerCount: 50,
          },
          {
            isArchived: false,
            isFork: false,
            name: "test-repo-5",
            stargazerCount: 50,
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

const firstPage = JSON.parse(JSON.stringify(data_stats));
firstPage.data.user.repositories.totalCount = 5;
firstPage.data.user.repositories.pageInfo.hasNextPage = true;
const error = {
  errors: [
    {
      type: "NOT_FOUND",
      path: ["user"],
      locations: [],
      message: "No se pudo resolver el usuario con el login de 'noname'.",
    },
  ],
};

const mock = new MockAdapter(axios);

beforeEach(() => {
  mock.onPost("https://api.github.com/graphql").reply((cfg) => {
    let req = JSON.parse(cfg.data);

    if (
      req.variables &&
      req.variables.startTime &&
      req.variables.startTime.startsWith("2003")
    ) {
      return [200, data_year2003];
    }
    return [
      200,
      req.query.includes("totalCommitContributions") ? data_stats : data_repo,
    ];
  });
});

afterEach(() => {
  mock.reset();
});

describe("Prueba de fetchStats", () => {
  it("debe obtener correct stats", async () => {
    let stats = await fetchStats("alvar3zjos3");
    const rank = calculateRank({
      all_commits: false,
      commits: 100,
      prs: 300,
      reviews: 50,
      issues: 200,
      repos: 3,
      stars: 300,
      followers: 100,
    });

    expect(stats).toStrictEqual({
      contributedTo: 61,
      name: "Jose Alvarez",
      totalCommits: 100,
      totalIssues: 200,
      totalPRs: 300,
      totalPRsMerged: 0,
      mergedPRsPercentage: 0,
      totalReviews: 50,
      totalStars: 300,
      totalFollowers: 100,
      totalRepositories: 3,
      totalDiscussionsStarted: 0,
      totalDiscussionsAnswered: 0,
      rank,
    });
  });

  it("cuenta también repositorios sin estrellas en páginas sucesivas", async () => {
    const second = JSON.parse(JSON.stringify(data_repo));
    second.data.user.repositories.items[1].stargazerCount = 0;
    mock.reset();
    mock.onPost().replyOnce(200, firstPage).onPost().replyOnce(200, second);
    const result = await fetchStats("dev", false, ["TEST-repo-4"]);
    expect(result).toMatchObject({
      totalStars: 300,
      totalRepositories: 4,
      totalFollowers: 100,
    });
    expect(mock.history.post).toHaveLength(2);
  });

  it("debe lanzar un error", async () => {
    mock.reset();
    mock.onPost("https://api.github.com/graphql").reply(200, error);

    await expect(fetchStats("alvar3zjos3")).rejects.toThrow(
      "Usuario no encontrado",
    );
  });

  it("debe obtener total commits", async () => {
    mock
      .onGet("https://api.github.com/search/commits?q=author:alvar3zjos3")
      .reply(200, { total_count: 1000 });

    let stats = await fetchStats("alvar3zjos3", true);
    const rank = calculateRank({
      all_commits: true,
      commits: 1000,
      prs: 300,
      reviews: 50,
      issues: 200,
      repos: 3,
      stars: 300,
      followers: 100,
    });

    expect(stats).toStrictEqual({
      contributedTo: 61,
      name: "Jose Alvarez",
      totalCommits: 1000,
      totalIssues: 200,
      totalPRs: 300,
      totalPRsMerged: 0,
      mergedPRsPercentage: 0,
      totalReviews: 50,
      totalStars: 300,
      totalFollowers: 100,
      totalRepositories: 3,
      totalDiscussionsStarted: 0,
      totalDiscussionsAnswered: 0,
      rank,
    });
  });

  it("debe lanzar un error específico error when include_all_commits true and invalid username", async () => {
    await expect(fetchStats("chema///---", true)).rejects.toThrow(
      new Error("Nombre de usuario no válido proporcionado."),
    );
  });

  it("debe lanzar un error específico error when include_all_commits true and API returns error", async () => {
    mock
      .onGet("https://api.github.com/search/commits?q=author:alvar3zjos3")
      .reply(200, { error: "Some test error message" });

    await expect(fetchStats("alvar3zjos3", true)).rejects.toThrow(
      new Error("No se pudo obtener el total de confirmaciones."),
    );
  });

  it("debe excluir stars of the `test-repo-1` repository", async () => {
    mock
      .onGet("https://api.github.com/search/commits?q=author:alvar3zjos3")
      .reply(200, { total_count: 1000 });

    let stats = await fetchStats("alvar3zjos3", true, ["test-repo-1"]);
    const rank = calculateRank({
      all_commits: true,
      commits: 1000,
      prs: 300,
      reviews: 50,
      issues: 200,
      repos: 3,
      stars: 200,
      followers: 100,
    });

    expect(stats).toStrictEqual({
      contributedTo: 61,
      name: "Jose Alvarez",
      totalCommits: 1000,
      totalIssues: 200,
      totalPRs: 300,
      totalPRsMerged: 0,
      mergedPRsPercentage: 0,
      totalReviews: 50,
      totalStars: 200,
      totalFollowers: 100,
      totalRepositories: 2,
      totalDiscussionsStarted: 0,
      totalDiscussionsAnswered: 0,
      rank,
    });
  });

  it("suma todas las páginas sin configuración adicional", async () => {
    mock.reset();
    mock.onPost().replyOnce(200, firstPage).onPost().replyOnce(200, data_repo);
    const result = await fetchStats("dev");
    expect(result).toMatchObject({
      totalStars: 400,
      totalRepositories: 5,
      totalFollowers: 100,
    });
    expect(mock.history.post).toHaveLength(2);
  });

  it("debe not fetch additional stats data when it not requested", async () => {
    let stats = await fetchStats("alvar3zjos3");
    const rank = calculateRank({
      all_commits: false,
      commits: 100,
      prs: 300,
      reviews: 50,
      issues: 200,
      repos: 3,
      stars: 300,
      followers: 100,
    });

    expect(stats).toStrictEqual({
      contributedTo: 61,
      name: "Jose Alvarez",
      totalCommits: 100,
      totalIssues: 200,
      totalPRs: 300,
      totalPRsMerged: 0,
      mergedPRsPercentage: 0,
      totalReviews: 50,
      totalStars: 300,
      totalFollowers: 100,
      totalRepositories: 3,
      totalDiscussionsStarted: 0,
      totalDiscussionsAnswered: 0,
      rank,
    });
  });

  it("debe obtener additional stats when it requested", async () => {
    let stats = await fetchStats("alvar3zjos3", false, [], true, true, true);
    const rank = calculateRank({
      all_commits: false,
      commits: 100,
      prs: 300,
      reviews: 50,
      issues: 200,
      repos: 3,
      stars: 300,
      followers: 100,
    });

    expect(stats).toStrictEqual({
      contributedTo: 61,
      name: "Jose Alvarez",
      totalCommits: 100,
      totalIssues: 200,
      totalPRs: 300,
      totalPRsMerged: 240,
      mergedPRsPercentage: 80,
      totalReviews: 50,
      totalStars: 300,
      totalFollowers: 100,
      totalRepositories: 3,
      totalDiscussionsStarted: 10,
      totalDiscussionsAnswered: 40,
      rank,
    });
  });

  it("debe obtener commits of provided year", async () => {
    let stats = await fetchStats(
      "alvar3zjos3",
      false,
      [],
      false,
      false,
      false,
      2003,
    );

    const rank = calculateRank({
      all_commits: false,
      commits: 428,
      prs: 300,
      reviews: 50,
      issues: 200,
      repos: 3,
      stars: 300,
      followers: 100,
    });

    expect(stats).toStrictEqual({
      contributedTo: 61,
      name: "Jose Alvarez",
      totalCommits: 428,
      totalIssues: 200,
      totalPRs: 300,
      totalPRsMerged: 0,
      mergedPRsPercentage: 0,
      totalReviews: 50,
      totalStars: 300,
      totalFollowers: 100,
      totalRepositories: 3,
      totalDiscussionsStarted: 0,
      totalDiscussionsAnswered: 0,
      rank,
    });
  });

  it("debe devolver correct data when user don't have any pull requests", async () => {
    mock.reset();
    mock
      .onPost("https://api.github.com/graphql")
      .reply(200, data_without_pull_requests);
    const stats = await fetchStats("alvar3zjos3", false, [], true);
    const rank = calculateRank({
      all_commits: false,
      commits: 100,
      prs: 0,
      reviews: 50,
      issues: 200,
      repos: 3,
      stars: 300,
      followers: 100,
    });

    expect(stats).toStrictEqual({
      contributedTo: 61,
      name: "Jose Alvarez",
      totalCommits: 100,
      totalIssues: 200,
      totalPRs: 0,
      totalPRsMerged: 0,
      mergedPRsPercentage: 0,
      totalReviews: 50,
      totalStars: 300,
      totalFollowers: 100,
      totalRepositories: 3,
      totalDiscussionsStarted: 0,
      totalDiscussionsAnswered: 0,
      rank,
    });
  });
});

describe("Integridad de las estadísticas", () => {
  it("acepta cero commits REST y usa login si el nombre es nulo", async () => {
    const payload = JSON.parse(JSON.stringify(data_stats));
    Object.assign(payload.data.user, { name: null, login: "dev" });
    mock.reset();
    mock.onPost().reply(200, payload);
    mock.onGet().reply(200, { total_count: 0 });
    await expect(fetchStats("dev", true)).resolves.toMatchObject({
      name: "dev",
      totalCommits: 0,
    });
  });

  it.each([null, -1, "10", undefined])(
    "rechaza un contador no válido (%s)",
    async (count) => {
      mock.reset();
      const user = {
        ...data_stats.data.user,
        openIssues: { totalCount: count },
      };
      mock.onPost().reply(200, { data: { user } });
      await expect(fetchStats("dev")).rejects.toThrow("Métricas");
    },
  );

  it("detiene una paginación con cursor repetido", async () => {
    mock.reset();
    mock.onPost().reply(200, firstPage);
    await expect(fetchStats("dev")).rejects.toThrow("Paginación");
    expect(mock.history.post).toHaveLength(2);
    expect(JSON.parse(mock.history.post[1].data).variables.after).toBe(
      "cursor",
    );
  });
});

it("acota ambos extremos del año UTC, también en años bisiestos", async () => {
  await fetchStats("dev", false, [], false, false, false, 2024);
  const { query, variables } = JSON.parse(mock.history.post[0].data);
  expect(query).toContain("from: $startTime, to: $endTime");
  expect(variables).toMatchObject({
    startTime: "2024-01-01T00:00:00Z",
    endTime: "2024-12-31T23:59:59Z",
  });
});
it.each([
  [false, 0],
  [false, 2020.5],
  [false, 9999],
  [true, 2020],
])("rechaza opciones de commits incompatibles %s %s", async (all, year) => {
  await expect(
    fetchStats("dev", all, [], false, false, false, year),
  ).rejects.toThrow("Año");
  expect(mock.history.post).toHaveLength(0);
});

it("usa el contador de estrellas sin consultar identidades", async () => {
  await fetchStats("dev");
  const { query } = JSON.parse(mock.history.post[0].data);
  expect(query).toContain("stargazerCount");
  expect(query).not.toContain("stargazers {");
});
