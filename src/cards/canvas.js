// @ts-check
import Card from "../common/Card.js";
import { encodeHTML } from "../common/html.js";
import { measureText } from "../common/render.js";

/** @typedef {ReturnType<typeof import("../common/color.js").getCardColors>} Palette */
const motion = `
@media (prefers-reduced-motion: no-preference) {
  @keyframes reveal { from { opacity:.5; transform:translateY(7px) } }
  @keyframes trace { from { stroke-dashoffset:100 } }
  @keyframes unfold { from { transform:scale(.86); opacity:.5 } }
  .reveal { animation:reveal .62s cubic-bezier(.22,.7,.25,1) backwards }
  .trace { animation:trace 1.35s cubic-bezier(.22,.7,.25,1) backwards }
  .unfold { transform-box:fill-box; transform-origin:center; animation:unfold .75s ease-out backwards }
}`;

/**
 * @param {string} value Texto sin escapar.
 * @param {number} size Tamaño en píxeles.
 * @param {number} width Límite de línea.
 * @param {boolean} mono Usar el ancho de una celda de código.
 * @returns {string} Prefijo visible sin partir un par sustituto.
 */
export function prefix(value, size, width, mono = false) {
  let used = 0,
    result = "";
  for (const char of value) {
    used +=
      char.charCodeAt(0) > 255
        ? size * 1.08
        : mono
          ? size * 0.62
          : measureText(char, size) * 1.15;
    if (used > width) {
      break;
    }
    result += char;
  }
  return result;
}

/**
 * Conserva el valor completo en la descripción accesible. Ajusta solo el texto visible.
 * @param {string} value Texto sin codificar.
 * @param {number} size Tamaño de letra.
 * @param {number} width Espacio disponible.
 * @returns {string} Texto XML.
 */
export function fit(value, size, width) {
  const visible = prefix(value, size, width);
  return encodeHTML(
    visible === value
      ? value
      : prefix(value, size, width - size).trimEnd() + "…",
  );
}

/**
 * @param {string} path Icono del catálogo interno.
 * @param {number} x Posición horizontal.
 * @param {number} y Posición vertical.
 * @param {number} size Lado del icono.
 * @returns {string} Icono escalado.
 */
export const glyph = (path, x, y, size = 16) =>
  `<svg x="${x}" y="${y}" viewBox="0 0 16 16" width="${size}" height="${size}" class="symbol">${path}</svg>`;

/**
 * @param {object} args Parámetros comunes de composición.
 * @param {Partial<import("./types.js").CommonOptions> & {hide_title?:boolean,custom_title?:string}} args.options Opciones originales.
 * @param {Palette} args.colors Paleta validada.
 * @param {string} args.title Título por defecto.
 * @param {string} args.description Descripción de los datos visibles.
 * @param {number} args.width Ancho final.
 * @param {number} args.height Alto final.
 * @param {string} args.layout Diseño del catálogo.
 * @param {string} args.body Composición SVG.
 * @returns {string} Tarjeta autónoma.
 */
export function canvas({
  options,
  colors,
  title,
  description,
  width,
  height,
  layout,
  body,
}) {
  const card = new Card({
    font: options.font,
    width,
    height,
    colors,
    defaultTitle: title,
    customTitle: options.custom_title,
    border_radius: options.border_radius ?? 16,
  });
  card.setHideBorder(options.hide_border ?? false);
  card.setAccessibilityDescription(description);
  card.setCSS(`
 text {font-family: 'Segoe UI',Arial,sans-serif;fill:${colors.textColor};font-variant-numeric:tabular-nums}
 .heading {font-weight:700;fill:${colors.titleColor}}
 .symbol {fill:${colors.iconColor}}
 .rule {stroke:${colors.textColor};stroke-opacity:.18}
 .mono {font-family:'SFMono-Regular',Consolas,'Liberation Mono',monospace}
 .quiet {opacity:.78}
 ${options.disable_animations ? "" : motion}`);
  return card.render(`<g data-layout="${layout}">${body}</g>`, true);
}

/**
 * @param {string} title Título visible.
 * @param {number} width Ancho de la composición.
 * @returns {string} Cabecera con regla.
 */
export const heading = (title, width) =>
  `<text class="heading" x="22" y="32" font-size="17" data-testid="header">${fit(title, 17, width - 44)}</text><path class="rule" d="M22 48H${width - 22}"/>`;
