// Cada invocación por lotes mantiene su propio Map. No hay caché global.
/**
 * Deduplica lecturas simultáneas y clona el resultado antes de renderizar.
 * @template {unknown[]} Args
 * @template Data
 * @param {Pick<import("./card-request.js").CardRequest, "cardCache">} req Solicitud interna.
 * @param {(...args: Args) => Promise<Data>} fetcher Operación de lectura.
 * @param {Args} args Argumentos independientes del tema.
 * @returns {Promise<Data>} Copia independiente de los datos de la tarjeta.
 */
export async function loadCardData(req, fetcher, ...args) {
  const cache = req.cardCache;
  if (!(cache instanceof Map)) {
    return fetcher(...args);
  }
  const requests = cache.get(fetcher) ?? new Map();
  cache.set(fetcher, requests);
  const key = JSON.stringify(args);
  // Cada mapa pertenece a una única función de lectura y a su tipo de retorno.
  const existing = /** @type {Promise<Data> | undefined} */ (requests.get(key));
  if (existing) {
    return structuredClone(await existing);
  }
  const pending = fetcher(...args).catch((error) => {
    requests.delete(key);
    throw error;
  });
  requests.set(key, pending);
  return structuredClone(await pending);
}
