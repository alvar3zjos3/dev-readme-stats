// @ts-check

/**
 * La Action comparte un Map en memoria durante un único lote. La API web
 * no comparte datos entre solicitudes. Los renderizadores pueden mutar los datos.
 * @param {{cardCache?: Map<string, unknown>}} req Solicitud interna.
 * @param {(...args: any[]) => Promise<any>} fetcher Función de lectura.
 * @param {...any} args Argumentos independientes del tema.
 * @returns {Promise<any>} Datos de la tarjeta.
 */
export async function loadCardData(req, fetcher, ...args) {
  const cache = req.cardCache;
  if (!(cache instanceof Map)) {
    return fetcher(...args);
  }
  const key = JSON.stringify([fetcher.name, ...args]);
  if (!cache.has(key)) {
    cache.set(key, await fetcher(...args));
  }
  return structuredClone(cache.get(key));
}
