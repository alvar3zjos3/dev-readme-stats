// @ts-check

import githubUsernameRegex from "github-username-regex";
import { calculateRank } from "../calculateRank.js";
import { retryer } from "../common/retryer.js";

import { excludeRepositories } from "../common/envs.js";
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
  repositories(first: 100, ownerAffiliations: OWNER, orderBy: {direction: DESC, field: STARGAZERS}, after: $after) {
    totalCount
    nodes {
      name
      stargazers {
        totalCount
      }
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
 * Obtiene información de estadísticas para un usuario dado.
 *
 * @param {object} variables Parámetros de la consulta.
 * @param {string} variables.username Nombre de usuario de GitHub.
 * @param {boolean} variables.includeMergedPullRequests Incluir solicitudes de extracción fusionadas.
 * @param {boolean} variables.includeDiscussions Incluir discusiones.
 * @param {boolean} variables.includeDiscussionsAnswers Incluir respuestas de discusiones.
 * @param {string|undefined} variables.endTime Último segundo del año UTC.
 * @param {string|undefined} variables.startTime Hora para comenzar el conteo de confirmaciones totales.
 * @returns {Promise<import('axios').AxiosResponse>} Respuesta de Axios.
 *
 * @description Esta función admite obtención de múltiples páginas si la variable de entorno 'FETCH_MULTI_PAGE_STARS' está configurada como verdadera.
 */
const statsFetcher = async ({
  username,
  includeMergedPullRequests,
  includeDiscussions,
  includeDiscussionsAnswers,
  endTime,
  startTime,
}) => {
  let stats;
  let hasNextPage = true;
  let endCursor = null;
  const MAX_PAGES = 100;
  const cursors = new Set();
  while (hasNextPage) {
    const variables = {
      login: username,
      after: endCursor,
      includeMergedPullRequests,
      includeDiscussions,
      includeDiscussionsAnswers,
      endTime,
      startTime,
    };
    const res = await retryer(fetcher, variables);
    if (res.data.errors) {
      return res;
    }

    // Almacenar datos de estadísticas.
    const { nodes: repoNodes, pageInfo } = res.data.data.user.repositories;
    if (
      !Array.isArray(repoNodes) ||
      typeof pageInfo?.hasNextPage !== "boolean" ||
      repoNodes.some((node) => !isCount(node?.stargazers?.totalCount))
    ) {
      throw new Error("Página de repositorios no válida");
    }
    if (stats) {
      stats.data.data.user.repositories.nodes.push(...repoNodes);
    } else {
      stats = res;
    }

    // La consulta ordena por estrellas. Al encontrar un cero ya no queda nada que sumar.

    hasNextPage =
      process.env.FETCH_MULTI_PAGE_STARS === "true" &&
      repoNodes.every((node) => node.stargazers.totalCount > 0) &&
      res.data.data.user.repositories.pageInfo.hasNextPage;
    endCursor = pageInfo.endCursor;
    if (hasNextPage) {
      if (
        !repoNodes.length ||
        typeof endCursor !== "string" ||
        !endCursor ||
        cursors.has(endCursor) ||
        cursors.size + 1 >= MAX_PAGES
      ) {
        throw new Error("Paginación incompleta o repetida");
      }
      cursors.add(endCursor);
    }
  }

  return stats;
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

  const res = await retryer(fetchTotalCommits, { login: username });
  const totalCount = res.data.total_count;
  if (!isCount(totalCount) || res.data.incomplete_results === true) {
    throw new CustomError(
      "No se pudo obtener el total de confirmaciones.",
      CustomError.GITHUB_REST_API_ERROR,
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
    totalDiscussionsStarted: 0,
    totalDiscussionsAnswered: 0,
    contributedTo: 0,
    rank: { level: "C", percentile: 100 },
  };

  const res = await statsFetcher({
    username,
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

  // Obtener estrellas mientras se filtran los repositorios a ocultar.
  const allExcludedRepos = [...exclude_repo, ...excludeRepositories];
  const repoToHide = new Set(allExcludedRepos);

  stats.totalStars = user.repositories.nodes
    .filter((data) => {
      return !repoToHide.has(data.name);
    })
    .reduce((prev, curr) => {
      return prev + curr.stargazers.totalCount;
    }, 0);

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
