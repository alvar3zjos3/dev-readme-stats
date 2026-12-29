// @ts-check
import { CustomError } from "./error.js";
import "./envs.js";

// Las claves pueden tener huecos. Una misma credencial solo se intenta una vez.
const tokens = [
  ...new Set(
    Object.keys(process.env)
      .filter((name) => /^PAT_[1-9]\d*$/.test(name))
      .sort((a, b) => Number(a.slice(4)) - Number(b.slice(4)))
      .map((name) => process.env[name]?.trim())
      .filter(Boolean),
  ),
];

export const RETRIES = tokens.length;

/**
 * Las cuotas individuales permiten pasar al siguiente token. Un límite
 * secundario con Retry-After se respeta sin cambiar de identidad.
 * @param {(variables: any, token: string, index: number) => Promise<import("axios").AxiosResponse>} fetcher Operación idempotente.
 * @param {unknown} variables Variables de la consulta.
 * @returns {Promise<import("axios").AxiosResponse>} Respuesta sin mensajes de transporte.
 */
export async function retryer(fetcher, variables) {
  if (!tokens.length) {
    throw new CustomError(
      "No se encontraron tokens de la API de GitHub",
      CustomError.NO_TOKENS,
    );
  }
  for (const [index, token] of tokens.entries()) {
    try {
      const response = await fetcher(variables, token, index);
      const errors = response.data?.errors;
      if (
        Array.isArray(errors) &&
        errors.some(
          (error) =>
            error?.type === "RATE_LIMITED" ||
            /rate limit/i.test(error?.message ?? ""),
        )
      ) {
        if (response.headers?.["retry-after"] != null) {
          break;
        }
        continue;
      }
      return response;
    } catch (error) {
      const { status, headers, data } = error?.response ?? {};
      if (!status) {
        throw new CustomError(
          "No se pudo consultar GitHub",
          CustomError.GRAPHQL_ERROR,
        );
      }
      const exhausted =
        status === 403 && String(headers?.["x-ratelimit-remaining"]) === "0";
      if (
        headers?.["retry-after"] == null &&
        (exhausted ||
          status === 401 ||
          data?.message === "Bad credentials" ||
          data?.message === "Sorry. Your account was suspended.")
      ) {
        continue;
      }
      throw new CustomError(
        `Error HTTP de GitHub (${status})`,
        CustomError.GITHUB_REST_API_ERROR,
      );
    }
  }
  throw new CustomError(
    "Tiempo de inactividad por límite de tasa de la API de GitHub",
    CustomError.MAX_RETRY,
  );
}
export default retryer;
