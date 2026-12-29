// @ts-check
import { request } from "../../src/common/http.js";
import { retryer } from "../../src/common/retryer.js";

// Es el TTL del CDN, no una garantía de limitación por cliente.
export const RATE_LIMIT_SECONDS = 5 * 60;

/**
 * @param {object} variables Variables de GraphQL.
 * @param {string} token Credencial de lectura.
 * @returns {Promise<import("axios").AxiosResponse>} Respuesta del proveedor.
 */
const fetchQuota = (variables, token) =>
  request(
    { query: "query { rateLimit { remaining } }", variables },
    { Authorization: `bearer ${token}` },
  );

/**
 * Publica solo la disponibilidad agregada, sin identidad ni cuotas.
 * @param {{query: Record<string, unknown>}} req Solicitud.
 * @param {{setHeader: Function, send: Function}} res Respuesta.
 * @returns {Promise<void>} Escribe una única respuesta.
 */
export default async function status(req, res) {
  const type =
    typeof req.query.type === "string" ? req.query.type.toLowerCase() : "";
  let up = false;
  try {
    const { data } = await retryer(fetchQuota, {});
    const remaining = data.data?.rateLimit?.remaining;
    up = !data.errors && Number.isSafeInteger(remaining) && remaining > 0;
  } catch {
    // Una consulta no verificable nunca se considera saludable.
  }
  res.setHeader("Content-Type", "application/json");
  res.setHeader(
    "Cache-Control",
    up ? `max-age=0, s-maxage=${RATE_LIMIT_SECONDS}` : "no-store",
  );
  if (type === "shields") {
    res.send({
      schemaVersion: 1,
      label: "Instancia pública",
      message: up ? "up" : "down",
      color: up ? "brightgreen" : "red",
      isError: !up,
    });
  } else {
    res.send(type === "json" ? { up } : up);
  }
}
