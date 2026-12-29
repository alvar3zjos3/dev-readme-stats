// @ts-check
import { MissingParamError, publicError } from "./error.js";
import { renderError } from "./render.js";

/**
 * @param {Pick<import("./card-request.js").CardResponse, "setHeader">} res Respuesta HTTP o adaptador de la Action.
 */
export function setSvgHeaders(res) {
  res.setHeader("Content-Type", "image/svg+xml");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
  );
}

/**
 * @param {import("./card-request.js").CardResponse} res Respuesta.
 * @param {unknown} error Error interno.
 * @param {Parameters<typeof renderError>[0]["renderOptions"]} renderOptions Colores de la tarjeta.
 * @returns {unknown} Respuesta de error sin caché.
 */
export function sendCardError(res, error, renderOptions) {
  res.setHeader("Cache-Control", "no-store");
  return res.send(
    renderError({
      ...publicError(error),
      renderOptions: {
        ...renderOptions,
        show_repo_link: !(error instanceof MissingParamError),
      },
    }),
  );
}
