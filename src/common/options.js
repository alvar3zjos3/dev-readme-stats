// @ts-check
import { knownMetric } from "../cards/symbols.js";
import { periods, userPattern } from "../history/period.js";
import { themes } from "../../themes/index.js";
import { parseArray, parseBoolean } from "./ops.js";

// El contrato estricto de la Action detecta también errores tipográficos.
// La API web admite parámetros adicionales de caché de clientes externos.
const common = [
  "font",
  "layout",
  "disable_animations",
  "bg_color",
  "border_color",
  "border_radius",
  "cache_seconds",
  "hide_border",
  "locale",
  "text_color",
  "theme",
  "title_color",
];
/** @type {{[K in import("./card-request.js").CardName]: NonNullable<import("./card-request.js").CardInputs[K]["layout"]>[]}} */
const layouts = {
  history: ["tendencia", "barras"],
  stats: ["normal", "panel", "portada"],
  pin: ["normal", "ficha"],
  gist: ["normal", "editor"],
  "top-langs": ["compact", "normal", "pie", "donut", "donut-vertical", "atlas"],
  wakatime: ["compact", "normal", "ciclos"],
};
/** @type {Record<import("./card-request.js").CardName, string[]>} */
const fields = {
  history: ["username", "days", "end_date", "compare_user"],
  stats: [
    "username",
    "hide",
    "hide_title",
    "card_width",
    "hide_rank",
    "show_icons",
    "include_all_commits",
    "exclude_forks",
    "commits_year",
    "line_height",
    "ring_color",
    "icon_color",
    "text_bold",
    "exclude_repo",
    "include_repo",
    "exclude_archived",
    "min_stars",
    "custom_title",
    "number_format",
    "number_precision",
    "rank_icon",
    "icon_style",
    "order",
    "columns",
    "show",
  ],
  "top-langs": [
    "username",
    "hide",
    "hide_title",
    "card_width",
    "langs_count",
    "exclude_repo",
    "include_repo",
    "exclude_archived",
    "min_stars",
    "size_weight",
    "count_weight",
    "custom_title",
    "hide_progress",
    "stats_format",
  ],
  pin: [
    "username",
    "repo",
    "icon_color",
    "show_owner",
    "description_lines_count",
  ],
  gist: ["id", "icon_color", "show_owner"],
  wakatime: [
    "username",
    "icon_color",
    "card_width",
    "line_height",
    "hide_title",
    "hide_progress",
    "custom_title",
    "langs_count",
    "hide",
    "api_domain",
    "display_format",
  ],
};
const flags = new Set([
  "exclude_archived",
  "exclude_forks",
  "show_owner",
  "hide_title",
  "hide_border",
  "hide_rank",
  "show_icons",
  "include_all_commits",
  "text_bold",
  "disable_animations",
  "hide_progress",
]);
/** @type {Record<string, [number, number]>} */
const boundedNumbers = {
  columns: [1, 3],
  days: [1, 365],
  min_stars: [0, 2147483647],
  card_width: [1, 10000],
  line_height: [1, 1000],
  langs_count: [1, 1000],
  border_radius: [0, 1000],
  number_precision: [0, 100],
  description_lines_count: [1, 100],
  commits_year: [1970, new Date().getUTCFullYear()],
  size_weight: [0, 100],
  count_weight: [0, 100],
};
/** @type {Record<string, string[]>} */
const choices = {
  font: ["sans", "serif", "mono"],
  icon_style: ["line", "badge"],
  rank_icon: ["default", "github", "percentile"],
  number_format: ["short", "long"],
  display_format: ["time", "percent"],
  api_domain: ["wakatime.com", "wakapi.dev"],
  stats_format: ["bytes", "percentages"],
};
/**
 * @param {string} name Identificador recibido de un consumidor externo.
 * @returns {name is import("./card-request.js").CardName} Pertenece al catálogo.
 */
function isCardName(name) {
  return Object.hasOwn(fields, name);
}

/**
 * Convierte los parámetros una sola vez. Solo se copian campos de la ruta.
 * @template {import("./card-request.js").CardName} K
 * @param {K} card Tipo de tarjeta.
 * @param {Record<string, unknown>} query Parámetros decodificados.
 * @param {boolean} strict Rechazar claves desconocidas.
 * @returns {import("./card-request.js").CardQuery<K> | null} Opciones normalizadas.
 */
export function parseCardOptions(card, query, strict) {
  if (!query || Array.isArray(query) || typeof query !== "object") {
    return null;
  }
  /** @type {Record<string, string | boolean | number | string[]>} */
  const result = {};
  if (card === "wakatime") {
    result.theme = "dark";
  }
  for (const [key, raw] of Object.entries(query)) {
    if (
      key in Object.prototype ||
      !["string", "boolean", "number"].includes(typeof raw)
    ) {
      return null;
    }
    if (!common.includes(key) && !fields[card].includes(key)) {
      if (strict) {
        return null;
      }
      continue;
    }
    const value = String(raw);
    if (value.length > 4096 || /[\u0000-\u001f]/u.test(value)) {
      return null;
    }
    if (flags.has(key)) {
      const flag = parseBoolean(value);
      if (flag === undefined) {
        return null;
      }
      result[key] = flag;
    } else if (Object.hasOwn(boundedNumbers, key)) {
      const [min, max] = boundedNumbers[key];
      const decimal = ["size_weight", "count_weight", "border_radius"].includes(
        key,
      );
      if (
        !(decimal ? /^\d+(?:\.\d+)?$/ : /^\d+$/).test(value) ||
        Number(value) < min ||
        Number(value) > max
      ) {
        return null;
      }
      result[key] = Number(value);
    } else if (key === "order") {
      const keys = value.split(",");
      if (
        keys.some((key) => !knownMetric(key)) ||
        keys.length !== new Set(keys).size
      ) {
        return null;
      }
      result[key] = keys;
    } else if (key === "cache_seconds") {
      if (!/^-?\d+$/.test(value) || !Number.isSafeInteger(Number(value))) {
        return null;
      }
      result[key] = Number(value);
    } else if (key === "theme") {
      if (Object.hasOwn(themes, value)) {
        result[key] = value;
      } else if (value && card !== "wakatime") {
        result[key] = "default";
      }
    } else if (key === "locale") {
      result[key] = value.toLowerCase();
    } else if (key === "include_repo" || key === "exclude_repo") {
      const names = value.split(",").map((name) => name.trim().toLowerCase());
      if (
        names.some(
          (name) =>
            !/^[a-z0-9._-]{1,100}$/.test(name) || name === "." || name === "..",
        )
      ) {
        return null;
      }
      result[key] = [...new Set(names)].sort();
    } else if (["hide", "show"].includes(key)) {
      result[key] = parseArray(value);
    } else {
      if (Object.hasOwn(choices, key) && !choices[key].includes(value)) {
        return null;
      }
      if (
        key === "layout" &&
        !layouts[card].some((layout) => layout === value)
      ) {
        // Estas rutas ignoraban layout en enlaces web anteriores a v1.5.
        if (
          !strict &&
          (card === "stats" || card === "pin" || card === "gist")
        ) {
          continue;
        }
        return null;
      }
      result[key] = value;
    }
  }
  if (result.columns !== undefined && result.layout !== "panel") {
    return null;
  }
  if (card === "history") {
    const { username, compare_user, days, end_date, locale } = result;
    if (
      (username !== undefined && !userPattern.test(String(username))) ||
      (compare_user !== undefined &&
        (!userPattern.test(String(compare_user)) ||
          String(compare_user).toLowerCase() ===
            String(username).toLowerCase())) ||
      (locale !== undefined && !["es", "en"].includes(String(locale))) ||
      !periods({
        days: days === undefined ? 30 : Number(days),
        end_date: end_date === undefined ? undefined : String(end_date),
        compare_user:
          compare_user === undefined ? undefined : String(compare_user),
      })
    ) {
      return null;
    }
  }
  if (
    result.commits_year !== undefined &&
    result.include_all_commits === true
  ) {
    return null;
  }
  return /** @type {import("./card-request.js").CardQuery<K>} */ (result);
}

/**
 * @param {string} card Tarjeta solicitada.
 * @param {Record<string, unknown>} query Parámetros de la tarjeta.
 * @param {boolean} strict Rechazar claves adicionales en la Action.
 * @returns {boolean} Opciones admitidas por el motor.
 */
export function validOptions(card, query, strict = true) {
  return isCardName(card) && parseCardOptions(card, query, strict) !== null;
}
