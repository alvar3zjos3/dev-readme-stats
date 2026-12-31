// @ts-check
import { project } from "./project.js";

import {
  measureText,
  flexLayout,
  iconWithLabel,
  createLanguageNode,
} from "../common/render.js";
import Card from "../common/Card.js";
import { getCardColors, colorForLanguage } from "../common/color.js";
import { kFormatter, wrapTextMultiline } from "../common/fmt.js";
import { icons } from "../common/icons.js";
import { parseEmojis } from "../common/ops.js";

const ICON_SIZE = 16;
const CARD_DEFAULT_WIDTH = 400;
const HEADER_MAX_LENGTH = 35;

/**
 * @typedef {import('./types.js').GistCardOptions} GistCardOptions Gist card options.
 * @typedef {import('../fetchers/types.js').GistData} GistData Gist data.
 */

/**
 * Renderiza la tarjeta de gist.
 *
 * @param {GistData} gistData Datos del gist.
 * @param {Partial<GistCardOptions>} options Opciones de tarjeta de gist.
 * @returns {string} Tarjeta de gist.
 */
const renderGistCard = (gistData, options = {}) => {
  const { name, nameWithOwner, description, language, starsCount, forksCount } =
    gistData;
  const {
    title_color,
    icon_color,
    text_color,
    bg_color,
    theme = "default",
    border_radius,
    border_color,
    show_owner = false,
    hide_border = false,
  } = options;

  // devuelve colores basados en tema con sobrescrituras adecuadas y predeterminados
  const colors = getCardColors({
    title_color,
    icon_color,
    text_color,
    bg_color,
    border_color,
    theme,
  });

  const lineWidth = 59;
  const linesLimit = 10;
  const desc = parseEmojis(description || "Sin descripción proporcionada");
  const { titleColor, textColor, iconColor, bgColor, borderColor } = colors;
  const languageName = language || "No especificado";
  const languageColor = colorForLanguage(languageName);
  const header = show_owner ? nameWithOwner : name;
  if (options.layout === "editor") {
    return project({
      options,
      colors,
      title: header,
      description: desc,
      language: languageName,
      color: languageColor,
      stars: starsCount,
      forks: forksCount,
      limit: linesLimit,
    });
  }
  const multiLineDescription = wrapTextMultiline(desc, lineWidth, linesLimit);
  const descriptionLines = multiLineDescription.length;
  const descriptionSvg = multiLineDescription
    .map((line) => `<tspan dy="1.2em" x="25">${line}</tspan>`)
    .join("");

  const lineHeight = descriptionLines > 3 ? 12 : 10;
  const height =
    (descriptionLines > 1 ? 120 : 110) + descriptionLines * lineHeight;

  const totalStars = kFormatter(starsCount);
  const totalForks = kFormatter(forksCount);
  const svgStars = iconWithLabel(
    icons.star,
    totalStars,
    "starsCount",
    ICON_SIZE,
  );
  const svgForks = iconWithLabel(
    icons.fork,
    totalForks,
    "forksCount",
    ICON_SIZE,
  );

  const svgLanguage = createLanguageNode(languageName, languageColor);

  const starAndForkCount = flexLayout({
    items: [svgLanguage, svgStars, svgForks],
    sizes: [
      measureText(languageName, 12),
      ICON_SIZE + measureText(`${totalStars}`, 12),
      ICON_SIZE + measureText(`${totalForks}`, 12),
    ],
    gap: 25,
  }).join("");

  const card = new Card({
    font: options.font,
    defaultTitle:
      header.length > HEADER_MAX_LENGTH
        ? `${header.slice(0, HEADER_MAX_LENGTH)}...`
        : header,
    titlePrefixIcon: icons.gist,
    width: CARD_DEFAULT_WIDTH,
    height,
    border_radius,
    colors: {
      titleColor,
      textColor,
      iconColor,
      bgColor,
      borderColor,
    },
  });

  card.setCSS(`
    .description { font: 400 13px 'Segoe UI', Ubuntu, Sans-Serif; fill: ${textColor} }
    .gray { font: 400 12px 'Segoe UI', Ubuntu, Sans-Serif; fill: ${textColor} }
    .icon { fill: ${iconColor} }
  `);
  card.setAccessibilityDescription(
    `${languageName}, ${starsCount} ${options.locale && options.locale !== "es" ? "stars" : "estrellas"}, ${forksCount} forks`,
  );
  if (options.disable_animations) {
    card.disableAnimations();
  }
  card.setHideBorder(hide_border);

  return card.render(`
    <text class="description" x="25" y="-5">
        ${descriptionSvg}
    </text>

    <g transform="translate(30, ${height - 75})">
        ${starAndForkCount}
    </g>
  `);
};

export { renderGistCard, HEADER_MAX_LENGTH };
export default renderGistCard;
