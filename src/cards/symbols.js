// @ts-check

// Trazos propios en una cuadrícula de 16 px. Solo se interpolan rutas del catálogo.
const paths = {
  stars: "M8 1.5l2 4.1 4.5.7-3.3 3.2.8 4.6L8 12l-4 2.1.8-4.6-3.3-3.2 4.5-.7Z",
  commits: "M1 8h3m8 0h3M12 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z",
  prs: "M3 5v6M1.5 3.5a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0ZM1.5 12.5a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0ZM8 4h3q2 0 2 2v5M10 2 8 4l2 2M11.5 12.5a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0Z",
  prs_merged: "M3 2v12M3 4q0 5 5 5h6M11 6l3 3-3 3",
  prs_merged_percentage:
    "M3 13 13 3M5.5 4a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0ZM13.5 12a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0Z",
  reviews: "M2 2h12v10H7l-4 2v-2H2ZM5 7l2 2 4-4",
  issues: "M14.5 8a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0ZM8 4.5V8m0 3v.2",
  discussions_started: "M1.5 2h13v10H8l-4 2v-2H1.5ZM5 7h6M8 4v6",
  discussions_answered: "M2 2h12v10H8l-4 2v-2H2ZM6 5 4 7l2 2M4 7h5q2 0 2 2",
  contribs: "M2 2h5v5H2ZM9 2h5v5H9ZM2 9h5v5H2ZM9 11.5h5m-2.5-2.5v5",
  followers:
    "M9 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM1.5 14q0-4 4.5-4t4.5 4M11 6h4m-2-2v4",
  repositories: "M3 12V3q0-1 1-1h9v12H4a2 2 0 0 1 0-4h9M6 4v4",
};

/** @param {string} id Clave de métrica.
 * @returns {id is keyof typeof paths} Pertenece al catálogo.
 */
export const knownMetric = (id) => Object.hasOwn(paths, id);

/**
 * @param {string} id Clave de métrica.
 * @param {string} original Símbolo predeterminado.
 * @param {import("./types.js").StatCardOptions["icon_style"] | undefined} style Variante elegida.
 * @param {string} color Tinta validada de la tarjeta.
 * @returns {string} Contenido SVG interno.
 */
export function metricSymbol(id, original, style, color) {
  if (!style || !knownMetric(id)) {
    return original;
  }
  const badge = style === "badge";
  return `<g data-icon="${badge ? "badge" : "line"}">${badge ? '<circle cx="8" cy="8" r="8" opacity=".22"/>' : ""}<path transform="${badge ? "translate(2.4 2.4) scale(.7)" : "scale(1)"}" fill="none" stroke="${color}" stroke-width="${badge ? 1.9 : 1.45}" stroke-linecap="round" stroke-linejoin="round" d="${paths[id]}"/></g>`;
}
