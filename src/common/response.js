// @ts-check
import { createHash } from "node:crypto";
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
 * Evita que Express revalide por su cuenta una tarjeta de error o sin caché.
 * La Action recibe el SVG mediante su adaptador send.
 * @param {import("./card-request.js").CardResponse} res Respuesta.
 * @param {string} svg Imagen generada.
 * @param {import("./card-request.js").CardRequest} [request] Solo para imágenes que admiten caché.
 * @returns {unknown} Resultado del adaptador.
 */
export function sendSvg(res, svg, request) {
  if (!res.end) {
    return res.send(svg);
  }
  if (request?.method === "GET" || request?.method === "HEAD") {
    const tag = `"${createHash("sha256").update(svg).digest("base64url")}"`;
    res.setHeader("ETag", `W/${tag}`);
    const match = request.headers?.["if-none-match"];
    if (
      match?.trim() === "*" ||
      match?.split(",").some((item) => item.trim().replace(/^W\//, "") === tag)
    ) {
      res.statusCode = 304;
      return res.end();
    }
  }
  return res.end(svg);
}

/**
 * @param {import("./card-request.js").CardResponse} res Respuesta.
 * @param {unknown} error Error interno.
 * @param {Parameters<typeof renderError>[0]["renderOptions"]} renderOptions Colores de la tarjeta.
 * @returns {unknown} Respuesta de error sin caché.
 */
export function sendCardError(res, error, renderOptions) {
  res.setHeader("Cache-Control", "no-store");
  return sendSvg(
    res,
    renderError({
      ...publicError(error),
      renderOptions: {
        ...renderOptions,
        show_repo_link: !(error instanceof MissingParamError),
      },
    }),
  );
}
