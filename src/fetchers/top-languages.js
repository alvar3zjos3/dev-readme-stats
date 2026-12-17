// @ts-check

import { retryer } from "../common/retryer.js";

import { excludeRepositories } from "../common/envs.js";
import { CustomError, MissingParamError } from "../common/error.js";
import { wrapTextMultiline } from "../common/fmt.js";
import { request } from "../common/http.js";

/**
 * Objeto recuperador de lenguajes principales.
 *
 * @param {any} variables Variables del recuperador.
 * @param {string} token Token de GitHub.
 * @returns {Promise<import("axios").AxiosResponse>} Respuesta del recuperador de lenguajes.
 */
const fetcher = (variables, token) => {
  return request(
    {
      query: `
      query userInfo($login: String!) {
        user(login: $login) {
          # fetch only owner repos & not forks
          repositories(ownerAffiliations: OWNER, isFork: false, first: 100) {
            nodes {
              name
              languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
                edges {
                  size
                  node {
                    color
                    name
                  }
                }
              }
            }
          }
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

/**
 * @typedef {import("./types").TopLangData} TopLangData Datos de lenguajes principales.
 */

/**
 * Obtiene los lenguajes principales para un usuario dado.
 *
 * @param {string} username Nombre de usuario de GitHub.
 * @param {string[]} exclude_repo Lista de repositorios a excluir.
 * @param {number} size_weight Ponderación a dar al tamaño.
 * @param {number} count_weight Ponderación a dar al conteo.
 * @returns {Promise<TopLangData>} Datos de lenguajes principales.
 */
const fetchTopLanguages = async (
  username,
  exclude_repo = [],
  size_weight = 1,
  count_weight = 0,
) => {
  if (!username) {
    throw new MissingParamError(["username"]);
  }

  const res = await retryer(fetcher, { login: username });

  if (res.data.errors) {
    if (res.data.errors[0].type === "NOT_FOUND") {
      throw new CustomError(
        res.data.errors[0].message || "No se pudo obtener el usuario.",
        CustomError.USER_NOT_FOUND,
      );
    }
    if (res.data.errors[0].message) {
      throw new CustomError(
        wrapTextMultiline(res.data.errors[0].message, 90, 1)[0],
        res.statusText,
      );
    }
    throw new CustomError(
      "Algo salió mal al intentar recuperar los datos de lenguaje usando la API de GraphQL.",
      CustomError.GRAPHQL_ERROR,
    );
  }

  const repoNodes = res.data.data.user.repositories.nodes;
  if (!Array.isArray(repoNodes)) {
    throw new Error("Repositorios no válidos");
  }
  const excluded = new Set([...exclude_repo, ...excludeRepositories]);
  const languages = new Map();
  for (const repo of repoNodes) {
    if (excluded.has(repo.name)) {
      continue;
    }
    if (!Array.isArray(repo.languages?.edges)) {
      throw new Error("Lenguajes no válidos");
    }
    for (const { node, size } of repo.languages.edges) {
      if (
        typeof node?.name !== "string" ||
        !node.name ||
        !Number.isSafeInteger(size) ||
        size < 0
      ) {
        throw new Error("Métrica de lenguaje no válida");
      }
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
};

export { fetchTopLanguages };
export default fetchTopLanguages;
