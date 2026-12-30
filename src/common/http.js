// @ts-check

import axios from "axios";
import { AsyncLocalStorage } from "node:async_hooks";

/** @type {AsyncLocalStorage<{deadline:number, remaining:number}>} */
const budgets = new AsyncLocalStorage();

/**
 * Comparte el límite de tiempo y solicitudes entre páginas, tokens y reintentos.
 * @template T
 * @param {() => Promise<T>} render Generador de una tarjeta.
 * @returns {Promise<T>} Resultado de la operación.
 */
export function withRequestBudget(render) {
  return budgets.run({ deadline: Date.now() + 8500, remaining: 100 }, render);
}

/**
 * Solo para lecturas idempotentes, incluida la consulta POST de GraphQL.
 * @param {import("axios").AxiosRequestConfig} config Solicitud de lectura.
 * @returns {Promise<import("axios").AxiosResponse>} Respuesta JSON.
 */
export async function readJson(config) {
  for (let attempt = 0; ; attempt++) {
    const budget = budgets.getStore();
    const timeout = budget
      ? Math.min(5000, budget.deadline - Date.now())
      : 5000;
    if (timeout <= 0 || (budget && --budget.remaining < 0)) {
      throw new Error("Se agotó el presupuesto de la tarjeta");
    }
    try {
      const response = await axios({
        ...config,
        timeout,
        signal: AbortSignal.timeout(timeout),
        maxRedirects: 0,
        maxContentLength: 2 * 1024 * 1024,
        responseType: "json",
        transitional: { silentJSONParsing: false },
      });
      if (
        !response.data ||
        typeof response.data !== "object" ||
        Array.isArray(response.data)
      ) {
        throw new Error("Respuesta JSON no válida");
      }
      return response;
    } catch (error) {
      if (!axios.isAxiosError(error)) {
        throw error;
      }
      const { status, headers } = error.response ?? {};
      if (
        status === 429 &&
        (String(headers?.["x-ratelimit-remaining"]) === "0" ||
          /secondary rate limit/i.test(error.response?.data?.message ?? ""))
      ) {
        throw error;
      }
      if (attempt || ![429, 500, 502, 503, 504].includes(status ?? 0)) {
        throw error;
      }
      const retryAfter = headers?.["retry-after"];
      const delay =
        retryAfter == null
          ? 500
          : /^\d+$/.test(retryAfter)
            ? Number(retryAfter) * 1000
            : Date.parse(retryAfter) - Date.now();
      // No reintentar antes de lo indicado ni bloquear al cliente con esperas largas.
      if (
        !Number.isFinite(delay) ||
        delay > 2000 ||
        delay < 0 ||
        (budget && Date.now() + delay >= budget.deadline)
      ) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

/**
 * @param {import('axios').AxiosRequestConfig['data']} data Consulta GraphQL.
 * @param {import('axios').AxiosRequestConfig['headers']} headers Encabezados.
 * @returns {Promise<import("axios").AxiosResponse>} Respuesta de GitHub.
 */
export const request = (data, headers) =>
  readJson({
    url: "https://api.github.com/graphql",
    method: "post",
    headers,
    data,
  });
