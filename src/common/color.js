// @ts-check

import { createRequire } from "node:module";
import { themes } from "../../themes/index.js";

/**
 * Verifica si una cadena es un color hexadecimal válido.
 *
 * @param {string} hexColor Cadena a verificar.
 * @returns {boolean} Verdadero si la cadena dada es un color hexadecimal válido.
 */
const isValidHexColor = (hexColor) => {
  return new RegExp(
    /^([A-Fa-f0-9]{8}|[A-Fa-f0-9]{6}|[A-Fa-f0-9]{3}|[A-Fa-f0-9]{4})$/,
  ).test(hexColor);
};

/**
 * Verifica si la cadena dada es un degradado válido.
 *
 * @param {string[]} colors Arreglo de colores.
 * @returns {boolean} Verdadero si la cadena dada es un degradado válido.
 */
const isValidGradient = (colors) => {
  return (
    colors.length > 2 &&
    /^-?\d+(?:\.\d+)?$/.test(colors[0]) &&
    colors.slice(1).every((color) => isValidHexColor(color))
  );
};

/**
 * @param {string | undefined} input Valor de la consulta o del tema.
 * @param {string} fallback Valor CSS de reserva.
 * @returns {string} Color sólido.
 */
function solidColor(input, fallback) {
  const value = input?.trim().replace(/^#/, "") ?? "";
  return isValidHexColor(value) ? `#${value}` : fallback;
}

/**
 * @param {string} input Fondo de la consulta o del tema.
 * @param {string} fallback Fondo de reserva.
 * @returns {string | string[]} Color o degradado validado.
 */
function background(input, fallback) {
  const parts = input
    .split(",")
    .map((part, i) => (i ? part.trim().replace(/^#/, "") : part.trim()));
  return isValidGradient(parts) ? parts : solidColor(input, fallback);
}

/**
 * Object containing card colors.
 * @typedef {{
 *  titleColor: string;
 *  iconColor: string;
 *  textColor: string;
 *  bgColor: string | string[];
 *  borderColor: string;
 *  ringColor: string;
 * }} CardColors
 */

/**
 * Returns theme based colors with proper overrides and defaults.
 *
 * @param {Object} args Function arguments.
 * @param {string=} args.title_color Card title color.
 * @param {string=} args.text_color Card text color.
 * @param {string=} args.icon_color Card icon color.
 * @param {string=} args.bg_color Card background color.
 * @param {string=} args.border_color Card border color.
 * @param {string=} args.ring_color Card ring color.
 * @param {string=} args.theme Card theme.
 * @returns {CardColors} Card colors.
 */
const getCardColors = ({
  title_color,
  text_color,
  icon_color,
  bg_color,
  border_color,
  ring_color,
  theme,
}) => {
  const defaultTheme = themes.default;
  /** @type {Record<string, {title_color: string, icon_color: string, text_color: string, bg_color: string, ring_color?: string, border_color?: string}>} */
  const catalog = themes;
  const selected =
    theme && Object.hasOwn(catalog, theme) ? catalog[theme] : catalog.default;
  const titleColor = solidColor(
    title_color || selected.title_color,
    "#" + defaultTheme.title_color,
  );
  const ringColor = solidColor(ring_color || selected.ring_color, titleColor);
  const iconColor = solidColor(
    icon_color || selected.icon_color,
    "#" + defaultTheme.icon_color,
  );
  const textColor = solidColor(
    text_color || selected.text_color,
    "#" + defaultTheme.text_color,
  );
  const bgColor = background(
    bg_color || selected.bg_color,
    "#" + defaultTheme.bg_color,
  );
  const borderColor = solidColor(
    border_color,
    "#" + (selected.border_color ?? defaultTheme.border_color),
  );

  return { titleColor, iconColor, textColor, bgColor, borderColor, ringColor };
};

export { isValidHexColor, isValidGradient, getCardColors };

/**
 * @param {string | null} value Color de lenguaje externo.
 * @returns {string} Color seguro para SVG.
 */
export const languageColor = (value) =>
  typeof value === "string" &&
  value.startsWith("#") &&
  isValidHexColor(value.slice(1))
    ? value
    : "#858585";

/** @type {Record<string, string>} */
const languageColors = createRequire(import.meta.url)("./languageColors.json");

/**
 * @param {string} name Lenguaje recibido de GitHub o WakaTime.
 * @returns {string} Color del catálogo o gris de reserva.
 */
export function colorForLanguage(name) {
  return languageColor(languageColors[name]);
}
