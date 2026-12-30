// @ts-check
import { excludeRepositories } from "../common/envs.js";

/**
 * Recorre una conexión GraphQL sin aceptar resultados parciales.
 * @template T
 * @param {import("./types.js").Connection<T>} first Primera página.
 * @param {(after: string) => Promise<import("./types.js").Connection<T>>} next Lectura por cursor.
 * @returns {AsyncGenerator<T>} Elementos de la conexión.
 */
export async function* pages(first, next) {
  const count = first.totalCount;
  const seen = new Set();
  let received = 0;
  let page = first;
  for (;;) {
    const { items, pageInfo, totalCount } = page;
    if (
      !Array.isArray(items) ||
      !Number.isSafeInteger(count) ||
      count !== totalCount ||
      typeof pageInfo?.hasNextPage !== "boolean"
    ) {
      throw new Error("Paginación no válida");
    }
    received += items.length;
    const { hasNextPage, endCursor } = pageInfo;
    if (!hasNextPage) {
      if (received !== count) {
        throw new Error("Paginación incompleta");
      }
      yield* items;
      return;
    }
    if (
      !items.length ||
      received >= count ||
      typeof endCursor !== "string" ||
      !endCursor ||
      seen.has(endCursor) ||
      seen.size >= 99
    ) {
      throw new Error("Paginación incompleta o repetida");
    }
    yield* items;
    seen.add(endCursor);
    page = await next(endCursor);
  }
}

/**
 * @param {import("./types.js").RepoFilters} filters Opciones de la tarjeta.
 * @returns {(repo: import("./types.js").RepoMetrics) => boolean} Selector por consulta.
 */
export function repositorySelector(filters) {
  const names = (/** @type {string[]} */ list) =>
    new Set(list.map((name) => name.trim().toLowerCase()));
  const excluded = names([
    ...excludeRepositories,
    ...(filters.exclude_repo ?? []),
  ]);
  const included = names(filters.include_repo ?? []);
  const seen = new Set();
  return (repo) => {
    const name = repo?.name?.toLowerCase();
    if (
      !name ||
      seen.has(name) ||
      !Number.isSafeInteger(repo.stargazerCount) ||
      repo.stargazerCount < 0 ||
      typeof repo.isArchived !== "boolean" ||
      typeof repo.isFork !== "boolean"
    ) {
      throw new Error("Repositorio incompleto o repetido");
    }
    seen.add(name);
    return (
      !excluded.has(name) &&
      (!included.size || included.has(name)) &&
      (!filters.exclude_archived || !repo.isArchived) &&
      (!filters.exclude_forks || !repo.isFork) &&
      repo.stargazerCount >= (filters.min_stars ?? 0)
    );
  };
}
