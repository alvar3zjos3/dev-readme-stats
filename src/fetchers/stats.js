// @ts-check

import githubUsernameRegex from "github-username-regex";
import { calculateRank } from "../calculateRank.js";
import { retryer } from "../common/retryer.js";

import { pages, repositorySelector } from "./repositories.js";
import { CustomError, MissingParamError } from "../common/error.js";
import { checkUserErrors } from "../common/error.js";
import { readJson, request } from "../common/http.js";

/**
 * @param {number} value Total devuelto por GitHub.
 * @returns {boolean} El valor es un entero no negativo.
 */
const isCount = (value) => Number.isSafeInteger(value) && value >= 0;

// Consultas GraphQL.
const GRAPHQL_REPOS_FIELD = `
  repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, orderBy: {direction: ASC, field: NAME}, after: $after) {
    totalCount
    items: nodes {
      isFork
      isArchived
      name
      stargazerCount
    }
    pageInfo {
      hasNextPage
      endCursor
    }
  }
`;

const GRAPHQL_REPOS_QUERY = `
  query userInfo($login: String!, $after: String) {
    user(login: $login) {
      ${GRAPHQL_REPOS_FIELD}
    }
  }
`;

const GRAPHQL_STATS_QUERY = `
  query userInfo($login: String!, $after: String, $includeMergedPullRequests: Boolean!, $includeDiscussions: Boolean!, $includeDiscussionsAnswers: Boolean!, $startTime: DateTime = null, $endTime: DateTime = null) {
    user(login: $login) {
      name
      login
      commits: contributionsCollection (from: $startTime, to: $endTime) {
        totalCommitContributions,
      }
      reviews: contributionsCollection {
        totalPullRequestReviewContributions
      }
      repositoriesContributedTo(first: 1, contributionTypes: [COMMIT, ISSUE, PULL_REQUEST, REPOSITORY]) {
        totalCount
      }
      pullRequests(first: 1) {
        totalCount
      }
      mergedPullRequests: pullRequests(states: MERGED) @include(if: $includeMergedPullRequests) {
        totalCount
      }
      openIssues: issues(states: OPEN) {
        totalCount
      }
      closedIssues: issues(states: CLOSED) {
        totalCount
      }
      followers {
        totalCount
      }
      repositoryDiscussions @include(if: $includeDiscussions) {
        totalCount
      }
      repositoryDiscussionComments(onlyAnswers: true) @include(if: $includeDiscussionsAnswers) {
        totalCount
      }
      ${GRAPHQL_REPOS_FIELD}
    }
  }
`;

/**
 * Objeto recuperador de estadísticas.
 *
 * @param {object & { after: string | null }} variables Variables del recuperador.
 * @param {string} token Token de GitHub.
 * @returns {Promise<import('axios').AxiosResponse>} Respuesta de Axios.
 */
const fetcher = (variables, token) => {
  const query = variables.after ? GRAPHQL_REPOS_QUERY : GRAPHQL_STATS_QUERY;
  return request(
    {
      query,
      variables,
    },
    {
      Authorization: `bearer ${token}`,
    },
  );
};

/**
 * Obtiene el total de confirmaciones usando la API REST.
 *
 * @param {{login: string}} variables Identidad de la consulta.
 * @param {string} token Token de GitHub.
 * @returns {Promise<import('axios').AxiosResponse>} Respuesta de Axios.
 *
 * @see https://developer.github.com/v3/search/#search-commits
 */
const fetchTotalCommits = (variables, token) => {
  return readJson({
    method: "get",
    url: `https://api.github.com/search/commits?q=author:${variables.login}`,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/vnd.github.cloak-preview",
      Authorization: `token ${token}`,
    },
  });
};

/**
 * Obtiene todas las confirmaciones de todos los repositorios de un usuario dado.
 *
 * @param {string} username Nombre de usuario de GitHub.
 * @returns {Promise<number>} Total de confirmaciones.
 *
 * @description Se hace de esta manera porque la API de GitHub no proporciona una forma de obtener todas las confirmaciones. Consulte
 * #92#issuecomment-661026467 y #211 para más información.
 */
const totalCommitsFetcher = async (username) => {
  if (!githubUsernameRegex.test(username)) {
    throw new Error("Nombre de usuario no válido proporcionado.");
  }

  const res = await retryer(fetchTotalCommits, { login: username }, "search");
  const totalCount = res.data.total_count;
  if (!isCount(totalCount) || res.data.incomplete_results === true) {
    throw new CustomError(
      "No se pudo obtener el total de confirmaciones.",
      CustomError.COMMITS_ERROR,
    );
  }
  return totalCount;
};

/**
 * Obtiene estadísticas para un usuario dado.
 *
 * @param {string} username Nombre de usuario de GitHub.
 * @param {boolean} include_all_commits Incluir todas las confirmaciones.
 * @param {string[]} exclude_repo Repositorios a excluir.
 * @param {boolean} include_merged_pull_requests Incluir solicitudes de extracción fusionadas.
 * @param {boolean} include_discussions Incluir discusiones.
 * @param {boolean} include_discussions_answers Incluir respuestas de discusiones.
 * @param {number|undefined} commits_year Año para contar las confirmaciones totales
 * @param {import("./types.js").RepoFilters} filters Selección de repositorios.
 * @returns {Promise<import("./types.js").StatsData>} Datos de estadísticas.
 */
const fetchStats = async (
  username,
  include_all_commits = false,
  exclude_repo = [],
  include_merged_pull_requests = false,
  include_discussions = false,
  include_discussions_answers = false,
  commits_year,
  filters = {},
) => {
  if (!username) {
    throw new MissingParamError(["username"]);
  }

  if (
    commits_year !== undefined &&
    (!Number.isInteger(commits_year) ||
      commits_year < 1970 ||
      commits_year > new Date().getUTCFullYear() ||
      include_all_commits)
  ) {
    throw new Error("Año de contribuciones no válido");
  }
  const stats = {
    name: "",
    totalPRs: 0,
    totalPRsMerged: 0,
    mergedPRsPercentage: 0,
    totalReviews: 0,
    totalCommits: 0,
    totalIssues: 0,
    totalStars: 0,
    totalRepositories: 0,
    totalFollowers: 0,
    totalDiscussionsStarted: 0,
    totalDiscussionsAnswered: 0,
    contributedTo: 0,
    rank: { level: "C", percentile: 100 },
  };

  const res = await retryer(fetcher, {
    login: username,
    after: null,
    includeMergedPullRequests: include_merged_pull_requests,
    includeDiscussions: include_discussions,
    includeDiscussionsAnswers: include_discussions_answers,
    endTime: commits_year ? `${commits_year}-12-31T23:59:59Z` : undefined,
    startTime: commits_year ? `${commits_year}-01-01T00:00:00Z` : undefined,
  });

  // Capturar errores de GraphQL.
  checkUserErrors(res.data.errors);

  const user = res.data.data.user;

  stats.name = user.name || user.login;

  // si include_all_commits, obtener todas las confirmaciones usando la API REST.
  if (include_all_commits) {
    stats.totalCommits = await totalCommitsFetcher(username);
  } else {
    stats.totalCommits = user.commits.totalCommitContributions;
  }

  stats.totalPRs = user.pullRequests.totalCount;
  if (include_merged_pull_requests) {
    stats.totalPRsMerged = user.mergedPullRequests.totalCount;
    stats.mergedPRsPercentage =
      (user.mergedPullRequests.totalCount / user.pullRequests.totalCount) *
        100 || 0;
  }
  stats.totalReviews = user.reviews.totalPullRequestReviewContributions;
  stats.totalIssues = user.openIssues.totalCount + user.closedIssues.totalCount;
  if (include_discussions) {
    stats.totalDiscussionsStarted = user.repositoryDiscussions.totalCount;
  }
  if (include_discussions_answers) {
    stats.totalDiscussionsAnswered =
      user.repositoryDiscussionComments.totalCount;
  }
  stats.contributedTo = user.repositoriesContributedTo.totalCount;

  stats.totalFollowers = user.followers.totalCount;
  const selected = repositorySelector({ ...filters, exclude_repo });
  /** @type {import("./types.js").Connection<import("./types.js").RepoMetrics>} */
  const first = user.repositories;
  for await (const repo of pages(first, async (after) => {
    const response = await retryer(fetcher, { login: username, after });
    checkUserErrors(response.data.errors);
    return response.data.data.user.repositories;
  })) {
    if (selected(repo)) {
      stats.totalStars += repo.stargazerCount;
      stats.totalRepositories++;
    }
  }

  if (
    typeof stats.name !== "string" ||
    !stats.name ||
    ![
      stats.totalCommits,
      stats.totalPRs,
      stats.totalPRsMerged,
      stats.totalReviews,
      user.openIssues.totalCount,
      user.closedIssues.totalCount,
      stats.totalStars,
      stats.totalDiscussionsStarted,
      stats.totalDiscussionsAnswered,
      stats.contributedTo,
      user.repositories.totalCount,
      user.followers.totalCount,
    ].every(isCount)
  ) {
    throw new Error("Métricas de GitHub no válidas");
  }
  stats.rank = calculateRank({
    all_commits: include_all_commits,
    commits: stats.totalCommits,
    prs: stats.totalPRs,
    reviews: stats.totalReviews,
    issues: stats.totalIssues,
    repos: user.repositories.totalCount,
    stars: stats.totalStars,
    followers: user.followers.totalCount,
  });

  return stats;
};

export { fetchStats };
export default fetchStats;
