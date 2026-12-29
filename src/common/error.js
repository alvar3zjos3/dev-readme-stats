// @ts-check

/**
 * @type {string} Mensaje general para pedir al usuario que intente más tarde.
 */
const TRY_AGAIN_LATER = "Por favor, intenta más tarde";

/**
 * @type {Object<string, string>} Mapa de tipos de error a mensajes de error secundarios.
 */
const SECONDARY_ERROR_MESSAGES = {
  MAX_RETRY:
    "Puedes desplegar tu propia instancia o esperar hasta que la pública ya no esté limitada",
  NO_TOKENS: TRY_AGAIN_LATER,
  COMMITS_ERROR: TRY_AGAIN_LATER,
  EMPTY_STATS: "Muestra al menos una estadística o el rango.",
  USER_NOT_FOUND:
    "Asegúrate de que el nombre de usuario proporcionado no sea una organización",
  GRAPHQL_ERROR: TRY_AGAIN_LATER,
  GITHUB_REST_API_ERROR: TRY_AGAIN_LATER,
  WAKATIME_USER_NOT_FOUND:
    "Asegúrate de que tengas un perfil público de WakaTime",
};

/**
 * Clase de error personalizado para manejar errores de Dev Readme Stats.
 */
class CustomError extends Error {
  /**
   * Constructor de error personalizado.
   *
   * @param {string} message Mensaje de error.
   * @param {string} type Tipo de error.
   */
  constructor(message, type) {
    super(message);
    this.type = type;
    this.secondaryMessage = SECONDARY_ERROR_MESSAGES[type] || type;
  }

  static MAX_RETRY = "MAX_RETRY";
  static NO_TOKENS = "NO_TOKENS";
  static USER_NOT_FOUND = "USER_NOT_FOUND";
  static GRAPHQL_ERROR = "GRAPHQL_ERROR";
  static GITHUB_REST_API_ERROR = "GITHUB_REST_API_ERROR";
  static GIST_NOT_FOUND = "GIST_NOT_FOUND";
  static REPO_NOT_FOUND = "REPO_NOT_FOUND";
  static COMMITS_ERROR = "COMMITS_ERROR";
  static EMPTY_STATS = "EMPTY_STATS";
}

/**
 * Clase de error de parámetro faltante.
 */
class MissingParamError extends Error {
  /**
   * Constructor de error de parámetro faltante.
   *
   * @param {string[]} missedParams Un arreglo de nombres de parámetros faltantes.
   * @param {string=} secondaryMessage Mensaje secundario opcional a mostrar.
   */
  constructor(missedParams, secondaryMessage) {
    const msg = `Parámetros faltantes ${missedParams
      .map((p) => `"${p}"`)
      .join(", ")} asegúrate de pasar los parámetros en la URL`;
    super(msg);
    this.missedParams = missedParams;
    this.secondaryMessage = secondaryMessage;
  }
}

// Solo se exponen textos de este catálogo, nunca la respuesta del proveedor.
const publicMessages = new Map([
  [CustomError.NO_TOKENS, "El servicio de estadísticas no está disponible"],
  [CustomError.USER_NOT_FOUND, "Usuario no encontrado"],
  [CustomError.REPO_NOT_FOUND, "Repositorio no encontrado"],
  [CustomError.GIST_NOT_FOUND, "Gist no encontrado"],
  [CustomError.GRAPHQL_ERROR, "No se pudo consultar GitHub"],
  [CustomError.GITHUB_REST_API_ERROR, "Error HTTP de GitHub"],
  [CustomError.MAX_RETRY, "Se agotó la cuota de GitHub"],
  [CustomError.COMMITS_ERROR, "No se pudo obtener el total de confirmaciones."],
  [
    CustomError.EMPTY_STATS,
    "No se pudo renderizar la tarjeta de estadísticas.",
  ],
  ["WAKATIME_USER_NOT_FOUND", "Usuario de WakaTime no encontrado"],
]);

/**
 * @param {unknown} error Excepción del motor o del proveedor.
 * @returns {{message: string, secondaryMessage?: string}} Texto público.
 */
export function publicError(error) {
  if (error instanceof MissingParamError) {
    // Solo se construye con los nombres y ejemplos literales de las rutas.
    return { message: error.message, secondaryMessage: error.secondaryMessage };
  }
  if (error instanceof CustomError) {
    const message = publicMessages.get(error.type);
    if (message) {
      return {
        message,
        secondaryMessage: SECONDARY_ERROR_MESSAGES[error.type],
      };
    }
  }
  return { message: "Algo salió mal", secondaryMessage: TRY_AGAIN_LATER };
}

export {
  CustomError,
  MissingParamError,
  SECONDARY_ERROR_MESSAGES,
  TRY_AGAIN_LATER,
};

/** Evita devolver mensajes internos de GitHub en una tarjeta pública.
 * @param {unknown} errors Errores devueltos por GraphQL.
 */
export function checkUserErrors(errors) {
  if (errors == null) {
    return;
  }
  if (Array.isArray(errors) && errors[0]?.type === "NOT_FOUND") {
    throw new CustomError("Usuario no encontrado", CustomError.USER_NOT_FOUND);
  }
  throw new CustomError(
    "No se pudo consultar GitHub",
    CustomError.GRAPHQL_ERROR,
  );
}
