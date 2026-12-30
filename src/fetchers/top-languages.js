// @ts-check
import { retryer } from "../common/retryer.js";
import { MissingParamError, checkUserErrors } from "../common/error.js";
import { request } from "../common/http.js";
import { pages, repositorySelector } from "./repositories.js";

const fields = `totalCount pageInfo { hasNextPage endCursor }
  items: edges { size node { color name } }`;
const repositoriesQuery = `
  query userInfo($login: String!, $after: String) {
    user(login: $login) {
      repositories(ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false,
        orderBy: {field: NAME, direction: ASC}, first: 100, after: $after) {
        totalCount pageInfo { hasNextPage endCursor }
        items: nodes {
          id name isArchived isFork stargazerCount
          languages(first: 25, orderBy: {field: SIZE, direction: DESC}) { ${fields} }
        }
      }
    }
  }`;
const languagesQuery = `
  query repoLanguages($id: ID!, $after: String!) {
    node(id: $id) {
      ... on Repository {
        isPrivate
        languages(first: 100, after: $after, orderBy: {field: SIZE, direction: DESC}) { ${fields} }
      }
    }
  }`;

/**
 * @param {string} query Consulta de lectura.
 * @param {Record<string, string | null>} variables Parámetros del cursor.
 * @returns {Promise<import("axios").AxiosResponse["data"]>} Datos completos de GraphQL.
 */
async function read(query, variables) {
  const res = await retryer(
    (params, token) =>
      request(
        { query, variables: params },
        { Authorization: `token ${token}` },
      ),
    variables,
  );
  checkUserErrors(res.data.errors);
  return res.data.data;
}

/**
 * @param {string} username Nombre de usuario.
 * @param {string[]} exclude_repo Repositorios excluidos.
 * @param {number} size_weight Peso de los bytes.
 * @param {number} count_weight Peso de la frecuencia entre repositorios.
 * @param {import("./types.js").RepoFilters} filters Selección de repositorios.
 * @returns {Promise<import("./types.js").TopLangData>} Puntuaciones por lenguaje.
 */
export async function fetchTopLanguages(
  username,
  exclude_repo = [],
  size_weight = 1,
  count_weight = 0,
  filters = {},
) {
  if (!username) {
    throw new MissingParamError(["username"]);
  }
  /** @typedef {import("./types.js").Connection<import("./types.js").LanguageEdge>} Languages */
  /** @typedef {import("./types.js").RepoMetrics & {id:string, languages: Languages}} Repository */
  /**
   * @param {string | null} after Cursor de repositorios.
   * @returns {Promise<import("./types.js").Connection<Repository>>} Página de repositorios.
   */
  const load = async (after) =>
    (await read(repositoriesQuery, { login: username, after })).user
      .repositories;
  const selected = repositorySelector({
    ...filters,
    exclude_repo,
    exclude_forks: true,
  });
  const languages = new Map();
  for await (const repo of pages(await load(null), load)) {
    if (!selected(repo)) {
      continue;
    }
    const seen = new Set();
    const edges = pages(repo.languages, async (after) => {
      const { node } = await read(languagesQuery, { id: repo.id, after });
      if (node?.isPrivate !== false) {
        throw new Error("Repositorio no disponible");
      }
      return node.languages;
    });
    for await (const { node, size } of edges) {
      if (
        typeof node?.name !== "string" ||
        !node.name ||
        seen.has(node.name) ||
        !Number.isSafeInteger(size) ||
        size < 0
      ) {
        throw new Error("Métrica de lenguaje no válida");
      }
      seen.add(node.name);
      const lang = languages.get(node.name) ?? {
        name: node.name,
        color: node.color,
        count: 0,
        size: 0,
      };
      lang.size += size;
      lang.count++;
      languages.set(node.name, lang);
    }
  }
  for (const lang of languages.values()) {
    lang.size =
      Math.pow(lang.size, size_weight) * Math.pow(lang.count, count_weight);
    if (!Number.isFinite(lang.size)) {
      throw new Error("Ponderación de lenguaje no válida");
    }
  }
  return Object.fromEntries(
    [...languages].sort((a, b) => b[1].size - a[1].size),
  );
}
export default fetchTopLanguages;
