// @ts-check

import { clampValue } from "./ops.js";

const MIN = 60;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/**
 * Duraciones comunes en segundos.
 */
const DURATIONS = {
  ONE_MINUTE: MIN,
  FIVE_MINUTES: 5 * MIN,
  FIFTEEN_MINUTES: 15 * MIN,
  THIRTY_MINUTES: 30 * MIN,

  ONE_HOUR: HOUR,
  TWO_HOURS: 2 * HOUR,
  FOUR_HOURS: 4 * HOUR,
  SIX_HOURS: 6 * HOUR,
  EIGHT_HOURS: 8 * HOUR,
  TWELVE_HOURS: 12 * HOUR,

  ONE_DAY: DAY,
  TWO_DAY: 2 * DAY,
  SIX_DAY: 6 * DAY,
  TEN_DAY: 10 * DAY,
};

/**
 * Valores comunes de TTL de caché en segundos.
 */
const CACHE_TTL = {
  STATS_CARD: {
    DEFAULT: DURATIONS.SIX_HOURS,
    MIN: DURATIONS.ONE_HOUR,
    MAX: DURATIONS.TWO_DAY,
  },
  TOP_LANGS_CARD: {
    DEFAULT: DURATIONS.ONE_DAY,
    MIN: DURATIONS.SIX_HOURS,
    MAX: DURATIONS.TEN_DAY,
  },
  PIN_CARD: {
    DEFAULT: DURATIONS.ONE_DAY,
    MIN: DURATIONS.SIX_HOURS,
    MAX: DURATIONS.TEN_DAY,
  },
  GIST_CARD: {
    DEFAULT: DURATIONS.ONE_DAY,
    MIN: DURATIONS.SIX_HOURS,
    MAX: DURATIONS.TEN_DAY,
  },
  WAKATIME_CARD: {
    DEFAULT: DURATIONS.SIX_HOURS,
    MIN: DURATIONS.ONE_HOUR,
    MAX: DURATIONS.TWO_DAY,
  },
};

/**
 * Resuelve los segundos de caché en función de los valores solicitados, predeterminados, mínimos y máximos.
 *
 * @param {Object} args El objeto de parámetros.
 * @param {number} args.requested Los segundos de caché solicitados.
 * @param {number} args.def Los segundos de caché predeterminados.
 * @param {number} args.min Los segundos de caché mínimos.
 * @param {number} args.max Los segundos de caché máximos.
 * @returns {number} Los segundos de caché resueltos.
 */
const resolveCacheSeconds = ({ requested, def, min, max }) => {
  let cacheSeconds = clampValue(isNaN(requested) ? def : requested, min, max);

  if (/^\d+$/.test(process.env.CACHE_SECONDS ?? "")) {
    const envCacheSeconds = Number(process.env.CACHE_SECONDS);
    if (Number.isSafeInteger(envCacheSeconds)) {
      cacheSeconds = envCacheSeconds;
    }
  }

  return cacheSeconds;
};

/**
 * Deshabilita el almacenamiento en caché estableciendo encabezados apropiados en el objeto de respuesta.
 *
 * @param {Pick<import("./card-request.js").CardResponse, "setHeader">} res El objeto de respuesta.
 */
const disableCaching = (res) => {
  // Deshabilita el almacenamiento en caché para navegadores, cachés compartidas/CDN y GitHub Camo.
  res.setHeader(
    "Cache-Control",
    "no-cache, no-store, must-revalidate, max-age=0, s-maxage=0",
  );
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
};

/**
 * Establece los encabezados Cache-Control en el objeto de respuesta.
 *
 * @param {Pick<import("./card-request.js").CardResponse, "setHeader">} res El objeto de respuesta.
 * @param {number} cacheSeconds Duración de la caché.
 * @returns {boolean} Si la respuesta admite revalidación.
 */
const setCacheHeaders = (res, cacheSeconds) => {
  if (cacheSeconds < 1 || process.env.NODE_ENV === "development") {
    disableCaching(res);
    return false;
  }

  res.setHeader(
    "Cache-Control",
    `max-age=${cacheSeconds}, ` +
      `s-maxage=${cacheSeconds}, ` +
      `stale-while-revalidate=${Math.min(cacheSeconds, DURATIONS.FIVE_MINUTES)}`,
  );
  return true;
};

export { resolveCacheSeconds, setCacheHeaders, DURATIONS, CACHE_TTL };
