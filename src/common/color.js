// @ts-check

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
 * Recupera un degradado si el color tiene más de un código hexadecimal válido, de lo contrario un color único.
 *
 * @param {string} color El color a analizar.
 * @param {string | string[]} fallbackColor El color de respaldo.
 * @returns {string | string[]} El degradado o color.
 */
const fallbackColor = (color, fallbackColor) => {
  let gradient = null;

  const normalizedColor = typeof color === "string" ? color.trim() : "";
  let colors = normalizedColor ? normalizedColor.split(",") : [];
  if (colors.length > 1) {
    colors = colors.map((c) => c.trim());
    if (isValidGradient(colors)) {
      gradient = colors;
    }
  }

  return (
    (gradient
      ? gradient
      : isValidHexColor(normalizedColor) && `#${normalizedColor}`) ||
    fallbackColor
  );
};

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
  const defaultTheme = themes["default"];
  const isThemeProvided = theme !== null && theme !== undefined;

  // @ts-ignore
  const selectedTheme =
    isThemeProvided && Object.hasOwn(themes, theme)
      ? themes[theme]
      : defaultTheme;

  const defaultBorderColor =
    "border_color" in selectedTheme
      ? selectedTheme.border_color
      : // @ts-ignore
        defaultTheme.border_color;

  // get the color provided by the user else the theme color
  // finally if both colors are invalid fallback to default theme
  const titleColor = fallbackColor(
    title_color || selectedTheme.title_color,
    "#" + defaultTheme.title_color,
  );

  // get the color provided by the user else the theme color
  // finally if both colors are invalid we use the titleColor
  const ringColor = fallbackColor(
    // @ts-ignore
    ring_color || selectedTheme.ring_color,
    titleColor,
  );
  const iconColor = fallbackColor(
    icon_color || selectedTheme.icon_color,
    "#" + defaultTheme.icon_color,
  );
  const textColor = fallbackColor(
    text_color || selectedTheme.text_color,
    "#" + defaultTheme.text_color,
  );
  const bgColor = fallbackColor(
    bg_color || selectedTheme.bg_color,
    "#" + defaultTheme.bg_color,
  );

  const borderColor = fallbackColor(
    border_color || defaultBorderColor,
    "#" + defaultBorderColor,
  );

  if (
    typeof titleColor !== "string" ||
    typeof textColor !== "string" ||
    typeof ringColor !== "string" ||
    typeof iconColor !== "string" ||
    typeof borderColor !== "string"
  ) {
    throw new Error(
      "Unexpected behavior, all colors except background should be string.",
    );
  }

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
