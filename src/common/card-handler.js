// @ts-check
import { isLocaleAvailable } from "../translations.js";
import { withRequestBudget } from "./http.js";
import { guardAccess } from "./access.js";
import { CACHE_TTL, resolveCacheSeconds, setCacheHeaders } from "./cache.js";
import { parseCardOptions } from "./options.js";
import { renderError } from "./render.js";
import { sendCardError, sendSvg, setSvgHeaders } from "./response.js";

const policies = {
  history: CACHE_TTL.STATS_CARD,
  stats: CACHE_TTL.STATS_CARD,
  pin: CACHE_TTL.PIN_CARD,
  gist: CACHE_TTL.GIST_CARD,
  "top-langs": CACHE_TTL.TOP_LANGS_CARD,
  wakatime: CACHE_TTL.WAKATIME_CARD,
};

/**
 * Aplica el mismo contrato HTTP a Express, Vercel y la Action.
 * @template {import("./card-request.js").CardName} K
 * @param {K} card Tarjeta solicitada.
 * @param {(req: import("./card-request.js").CardRequest, options: import("./card-request.js").CardQuery<K>) => Promise<string>} render Carga de datos y dibujo.
 * @returns {(req: import("./card-request.js").CardRequest, res: import("./card-request.js").CardResponse) => Promise<unknown>} Controlador de la ruta.
 */
export function cardHandler(card, render) {
  const ttl = policies[card];
  const type =
    card === "gist" ? "gist" : card === "wakatime" ? "wakatime" : "username";
  return async (req, res) => {
    setSvgHeaders(res);
    const options = parseCardOptions(card, req.query, false);
    if (!options) {
      res.setHeader("Cache-Control", "no-store");
      return sendSvg(
        res,
        renderError({ message: "Opciones de tarjeta no válidas" }),
      );
    }
    const { username, id, locale, cache_seconds } = options;
    const access = guardAccess({
      res,
      id: (type === "gist" ? id : username) ?? "",
      type,
      colors: options,
    });
    if (!access.isPassed) {
      return access.result;
    }
    if (
      card === "history" &&
      "compare_user" in options &&
      typeof options.compare_user === "string"
    ) {
      const peer = guardAccess({
        res,
        id: options.compare_user,
        type: "username",
        colors: options,
      });
      if (!peer.isPassed) {
        return peer.result;
      }
    }
    if (locale && !isLocaleAvailable(locale)) {
      res.setHeader("Cache-Control", "no-store");
      return sendSvg(
        res,
        renderError({
          message: "Algo salió mal",
          secondaryMessage: "Lenguaje no encontrado",
          renderOptions: options,
        }),
      );
    }

    let svg;
    try {
      svg = await withRequestBudget(() => render(req, options));
    } catch (error) {
      return sendCardError(res, error, options);
    }
    const cacheable = setCacheHeaders(
      res,
      resolveCacheSeconds({
        requested: cache_seconds ?? ttl.DEFAULT,
        def: ttl.DEFAULT,
        min: ttl.MIN,
        max: ttl.MAX,
      }),
    );
    return sendSvg(res, svg, cacheable ? req : undefined);
  };
}
