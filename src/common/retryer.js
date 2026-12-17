// @ts-check

import { CustomError } from "./error.js";
import "./envs.js";

// Las claves pueden no ser consecutivas. Nunca enviar "bearer undefined".
const tokenKeys = Object.keys(process.env)
  .filter((key) => /^PAT_[1-9]\d*$/.test(key) && process.env[key]?.trim())
  .sort((a, b) => Number(a.slice(4)) - Number(b.slice(4)));
const RETRIES = process.env.NODE_ENV === "test" ? 7 : tokenKeys.length;

/**
 * @typedef {import("axios").AxiosResponse} AxiosResponse Axios response.
 * @typedef {(variables: any, token: string, retriesForTests?: number) => Promise<AxiosResponse>} FetcherFunction Fetcher function.
 */

/**
 * Intenta ejecutar la función fetcher hasta que tenga éxito o se alcance el número máximo de reintentos.
 *
 * @param {FetcherFunction} fetcher La función fetcher.
 * @param {any} variables Objeto con argumentos para pasar a la función fetcher.
 * @param {number} retries Cuántas veces reintentar.
 * @returns {Promise<any>} La respuesta de la función fetcher.
 */
const retryer = async (fetcher, variables, retries = 0) => {
  if (!RETRIES) {
    throw new CustomError(
      "No se encontraron tokens de la API de GitHub",
      CustomError.NO_TOKENS,
    );
  }

  if (retries >= RETRIES) {
    throw new CustomError(
      "Tiempo de inactividad por límite de tasa de la API de GitHub",
      CustomError.MAX_RETRY,
    );
  }

  try {
    // Las pruebas usan tokens ficticios.
    const response = await fetcher(
      variables,
      process.env.NODE_ENV === "test"
        ? "test"
        : process.env[tokenKeys[retries]],
      // utilizado en pruebas para simular limitación de tasa
      retries,
    );

    // reacciona tanto a señales de limitación de tasa basadas en tipo como en mensaje.
    // https://github.com/alvar3zjos3/dev-readme-stats/issues/4425
    const errors = response?.data?.errors;
    const errorType = errors?.[0]?.type;
    const errorMsg = errors?.[0]?.message || "";
    const isRateLimited =
      (errors && errorType === "RATE_LIMITED") || /rate limit/i.test(errorMsg);

    // si se alcanza el límite de tasa, aumenta los REINTENTOS y llama recursivamente al retryer
    // con nombre de usuario y REINTENTOS actuales
    if (isRateLimited) {
      retries++;
      // devuelve directamente de la función
      return retryer(fetcher, variables, retries);
    }

    // finalmente devuelve la respuesta
    return response;
  } catch (err) {
    /** @type {any} */
    const e = err;

    // error de red/inesperado → dejar que la persona que llama lo trate como un fracaso
    if (!e?.response) {
      throw new CustomError(
        "No se pudo consultar GitHub",
        CustomError.GRAPHQL_ERROR,
      );
    }

    // prettier-ignore
    // también comprobando credenciales incorrectas si algún token se invalida
    const isBadCredential =
      e?.response?.data?.message === "Bad credentials";
    const isAccountSuspended =
      e?.response?.data?.message === "Sorry. Your account was suspended.";

    if (isBadCredential || isAccountSuspended) {
      retries++;
      // devuelve directamente de la función
      return retryer(fetcher, variables, retries);
    }

    throw new CustomError(
      `Error HTTP de GitHub (${e.response.status})`,
      CustomError.GITHUB_REST_API_ERROR,
    );
  }
};

export { retryer, RETRIES };
export default retryer;
