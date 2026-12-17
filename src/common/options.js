// El contrato estricto de la Action detecta también errores tipográficos.
// La API web admite parámetros adicionales de caché de clientes externos.
const common = [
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
const fields = {
  stats: [
    "username",
    "hide",
    "hide_title",
    "card_width",
    "hide_rank",
    "show_icons",
    "include_all_commits",
    "commits_year",
    "line_height",
    "ring_color",
    "icon_color",
    "text_bold",
    "exclude_repo",
    "custom_title",
    "disable_animations",
    "number_format",
    "number_precision",
    "rank_icon",
    "show",
  ],
  "top-langs": [
    "username",
    "hide",
    "hide_title",
    "card_width",
    "layout",
    "langs_count",
    "exclude_repo",
    "size_weight",
    "count_weight",
    "custom_title",
    "disable_animations",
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
    "layout",
    "langs_count",
    "hide",
    "api_domain",
    "display_format",
    "disable_animations",
  ],
};
const flags = new Set([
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
const boundedNumbers = {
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
const choices = {
  rank_icon: ["default", "github", "percentile"],
  number_format: ["short", "long"],
  display_format: ["time", "percent"],
  api_domain: ["wakatime.com", "wakapi.dev"],
  stats_format: ["bytes", "percentages"],
};
/**
 * Rechaza estructuras anidadas, opciones ambiguas y tamaños no representables.
 * @param {string} card Tarjeta solicitada.
 * @param {Record<string, unknown>} query Opciones ya decodificadas.
 * @param {boolean} strict Rechazar también claves adicionales.
 * @returns {boolean} Todas las opciones se pueden procesar.
 */
export function validOptions(card, query, strict = true) {
  if (
    !Object.hasOwn(fields, card) ||
    !query ||
    Array.isArray(query) ||
    typeof query !== "object"
  ) {
    return false;
  }
  if (
    query.commits_year !== undefined &&
    String(query.include_all_commits).toLowerCase() === "true"
  ) {
    return false;
  }
  for (const [key, raw] of Object.entries(query)) {
    if (
      key in Object.prototype ||
      !["string", "boolean", "number"].includes(typeof raw)
    ) {
      return false;
    }
    if (!common.includes(key) && !fields[card].includes(key)) {
      if (strict) {
        return false;
      }
      continue;
    }
    const value = String(raw);
    if (value.length > 4096 || /[\u0000-\u001f]/u.test(value)) {
      return false;
    }
    if (flags.has(key) && !/^(true|false)$/i.test(value)) {
      return false;
    }
    if (Object.hasOwn(choices, key) && !choices[key].includes(value)) {
      return false;
    }
    if (
      key === "layout" &&
      !(
        card === "wakatime"
          ? ["compact", "normal"]
          : ["compact", "normal", "pie", "donut", "donut-vertical"]
      ).includes(value)
    ) {
      return false;
    }
    if (Object.hasOwn(boundedNumbers, key)) {
      const [min, max] = boundedNumbers[key];
      const decimal = ["size_weight", "count_weight", "border_radius"].includes(
        key,
      );
      if (
        !(decimal ? /^\d+(?:\.\d+)?$/ : /^\d+$/).test(value) ||
        Number(value) < min ||
        Number(value) > max
      ) {
        return false;
      }
    }
  }
  return true;
}
