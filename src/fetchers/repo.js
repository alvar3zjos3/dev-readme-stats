// @ts-check

import { CustomError, MissingParamError } from "../common/error.js";
import { request } from "../common/http.js";
import { retryer } from "../common/retryer.js";

/**
 * Obtenedor de datos de repositorio.
 *
 * @param {object} variables Variables del obtenedor.
 * @param {string} token Token de GitHub.
 * @returns {Promise<import('axios').AxiosResponse>} La respuesta.
 */
const fetcher = (variables, token) => {
  return request(
    {
      query: `
      fragment RepoInfo on Repository {
        name
        nameWithOwner
        isPrivate
        isArchived
        isTemplate
        stargazerCount
        description
        primaryLanguage {
          color
          id
          name
        }
        forkCount
      }
      query getRepo($login: String!, $repo: String!) {
        repository(owner: $login, name: $repo) {
          ...RepoInfo
        }
      }
    `,
      variables,
    },
    {
      Authorization: `token ${token}`,
    },
  );
};

const urlExample = "/api/pin?username=USERNAME&amp;repo=REPO_NAME";

/**
 * @typedef {import("./types.js").RepositoryData} RepositoryData Repository data.
 */

/**
 * Obtiene datos del repositorio.
 *
 * @param {string} username Nombre de usuario de GitHub.
 * @param {string} reponame Nombre del repositorio de GitHub.
 * @returns {Promise<RepositoryData>} Datos del repositorio.
 */
const fetchRepo = async (username, reponame) => {
  if (!username && !reponame) {
    throw new MissingParamError(["username", "repo"], urlExample);
  }
  if (!username) {
    throw new MissingParamError(["username"], urlExample);
  }
  if (!reponame) {
    throw new MissingParamError(["repo"], urlExample);
  }

  const res = await retryer(fetcher, { login: username, repo: reponame });
  const repo = res.data.data?.repository;
  if (res.data.errors?.length || !repo || repo.isPrivate !== false) {
    throw new CustomError(
      "Repositorio no encontrado",
      CustomError.REPO_NOT_FOUND,
    );
  }
  if (
    typeof repo.name !== "string" ||
    !repo.name ||
    ![repo.stargazerCount, repo.forkCount].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    )
  ) {
    throw new Error("Datos de repositorio no válidos");
  }
  return { ...repo, starCount: repo.stargazerCount };
};

export { fetchRepo };
export default fetchRepo;
