// @ts-check

import { sendSvg } from "./response.js";
import { renderError } from "./render.js";
import { blacklist } from "./blacklist.js";
import { whitelist, gistWhitelist } from "./envs.js";

const NOT_WHITELISTED_USERNAME_MESSAGE =
  "Este nombre de usuario no está en la lista blanca";
const NOT_WHITELISTED_GIST_MESSAGE =
  "Este ID de gist no está en la lista blanca";
const BLACKLISTED_MESSAGE = "Este nombre de usuario está en la lista negra";

/**
 * Protege el acceso usando lista blanca/negra.
 *
 * @param {Object} args El objeto de parámetros.
 * @param {import("./card-request.js").CardResponse} args.res El objeto de respuesta.
 * @param {string} args.id Identificador de recurso (nombre de usuario o id de gist).
 * @param {"username"|"gist"|"wakatime"} args.type El tipo de identificador.
 * @param {{ title_color?: string, text_color?: string, bg_color?: string, border_color?: string, theme?: string }} args.colors Opciones de color para la tarjeta de error.
 * @returns {{ isPassed: boolean, result?: unknown }} El objeto de resultado que indica éxito o fracaso.
 */
const guardAccess = ({ res, id, type, colors }) => {
  if (!["username", "gist", "wakatime"].includes(type)) {
    throw new Error(
      'Tipo inválido. Se esperaba "username", "gist" o "wakatime".',
    );
  }

  const currentWhitelist = type === "gist" ? gistWhitelist : whitelist;
  const notWhitelistedMsg =
    type === "gist"
      ? NOT_WHITELISTED_GIST_MESSAGE
      : NOT_WHITELISTED_USERNAME_MESSAGE;

  let message;
  if (currentWhitelist && !currentWhitelist.includes(id)) {
    message = notWhitelistedMsg;
  } else if (
    type === "username" &&
    !currentWhitelist &&
    blacklist.some((name) => name.toLowerCase() === id.toLowerCase())
  ) {
    message = BLACKLISTED_MESSAGE;
  }
  if (message) {
    res.setHeader("Cache-Control", "no-store");
    const result = sendSvg(
      res,
      renderError({
        message,
        secondaryMessage: "Por favor, despliega tu propia instancia",
        renderOptions: { ...colors, show_repo_link: false },
      }),
    );
    return { isPassed: false, result };
  }
  return { isPassed: true };
};

export { guardAccess };
