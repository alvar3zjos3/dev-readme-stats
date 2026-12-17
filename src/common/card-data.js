// Cada invocación por lotes mantiene su propio Map. No hay caché global.
/**
 * Deduplica lecturas simultáneas y clona el resultado antes de renderizar.
 * @param {{cardCache?: Map<Function, Map<string, Promise<unknown>>>}} req Solicitud interna.
 * @param {(...args: any[]) => Promise<any>} fetcher Operación de lectura.
 * @param {...any} args Argumentos independientes del tema.
 * @returns {Promise<any>} Copia independiente de los datos de la tarjeta.
 */
export async function loadCardData(req, fetcher, ...args) {
  const cache = req.cardCache;
  if (!(cache instanceof Map)) {
    return fetcher(...args);
  }
  if (!cache.has(fetcher)) {
    cache.set(fetcher, new Map());
  }
  const requests = cache.get(fetcher);
  const key = JSON.stringify(args);
  if (!requests.has(key)) {
    const pending = fetcher(...args).catch((error) => {
      requests.delete(key);
      throw error;
    });
    requests.set(key, pending);
  }
  return structuredClone(await requests.get(key));
}
