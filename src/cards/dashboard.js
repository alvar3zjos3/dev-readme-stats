// @ts-check
import { encodeHTML } from "../common/html.js";
import { rankIcon } from "../common/icons.js";
import { canvas, fit, glyph, heading } from "./canvas.js";

/**
 * @typedef {{icon:string,label:string,id:string,display:string}} Metric
 * @typedef {Partial<import("./types.js").StatCardOptions>} Options
 * @typedef {import("../fetchers/types.js").StatsData["rank"]} Rank
 */

/**
 * @param {Rank} rank Percentil real de GitHub.
 * @param {Options} options Opciones de rango.
 * @param {string} color Tinta del indicador.
 * @param {number} x Centro horizontal.
 * @param {number} y Centro vertical.
 * @returns {string} Indicador de rango con 41 marcas.
 */
function dial(rank, options, color, x, y) {
  const ticks = Array.from(
    { length: 41 },
    (_, i) =>
      `<path d="M0 -63v${i % 5 === 0 ? 10 : 5}" transform="rotate(${i * 7 - 140})" stroke-width="${i % 5 === 0 ? 2.5 : 1.5}"/>`,
  ).join("");
  const progress = (100 - rank.percentile) * 0.78;
  return `<g data-testid="rank-circle" transform="translate(${x} ${y})">
 <g stroke="${color}" opacity=".72">${ticks}</g>
 <g fill="none" stroke="${color}" transform="rotate(130)" stroke-width="6" stroke-linecap="round">
 <circle r="46" opacity=".14" pathLength="100" stroke-dasharray="78 100"/>
 <circle r="46" class="trace" pathLength="100" stroke-dasharray="${progress} 100"/>
 </g>
 <g fill="${color}" transform="translate(5 -3)" font-size="${options.rank_icon === "percentile" ? 15 : 33}" font-weight="700">${rankIcon(options.rank_icon ?? "default", rank.level, rank.percentile)}</g>
 </g>`;
}

/**
 * @param {object} args Datos comunes a ambos diseños.
 * @param {Metric[]} args.items Métricas visibles en el orden de la API.
 * @param {Rank} args.rank Rango calculado.
 * @param {Options} args.options Opciones de presentación.
 * @param {import("./canvas.js").Palette} args.colors Paleta del tema.
 * @param {string} args.title Título localizado.
 * @param {string} args.description Descripción accesible.
 * @returns {string} SVG de estadísticas.
 */
export function dashboard({
  items,
  rank,
  options,
  colors,
  title,
  description,
}) {
  const panel = options.layout === "panel";
  const cols = Math.max(
    1,
    Math.min(items.length, panel ? (options.columns ?? 2) : 1),
  );
  const width = Math.max(
    cols === 3 ? 680 : 500,
    options.card_width ?? (panel ? 590 : 560),
  );
  const top = options.hide_title ? 14 : 56;
  const icons = options.show_icons !== false;
  const weight = options.text_bold === false ? 400 : 700;
  const lead = options.line_height ? Number(options.line_height) : 25;
  const caption = options.custom_title ?? title;
  let body = "",
    height;
  if (panel || !items.length) {
    const offset = options.hide_rank || !items.length ? 22 : 178;
    const cell = (width - offset - 18) / cols;
    const step = Math.max(64, lead + 42);
    const rows = Math.ceil(items.length / cols);
    const area = Math.max(options.hide_rank ? 0 : 150, rows * step);
    height = top + area + 14;
    if (!options.hide_title) {
      body += heading(caption, width);
    }
    if (!options.hide_rank) {
      body += dial(
        rank,
        options,
        colors.ringColor,
        items.length ? 88 : width / 2,
        top + area / 2,
      );
      if (items.length) {
        body += `<path class="rule" d="M163 ${top + 8}v${area - 16}"/>`;
      }
    }
    body += items
      .map((item, i) => {
        const x = offset + (i % cols) * cell,
          y = top + (area - rows * step) / 2 + Math.floor(i / cols) * step;
        return `<g transform="translate(${x} ${y})">
 ${i >= cols ? `<path class="rule" d="M4 0h${cell - 12}"/>` : ""}
 <g class="reveal" style="animation-delay:${i * 65}ms">
 ${icons ? glyph(item.icon, 5, step / 2 - 17, 15) : ""}
 <text x="${icons ? 26 : 5}" y="${step / 2 - 4}" font-size="${Math.min(26, ((cell - 32) * 1.58) / item.display.length)}" font-weight="${weight}" data-testid="${item.id}">${encodeHTML(item.display)}</text>
 <text x="5" y="${step / 2 + 17}" font-size="12" class="quiet">${fit(item.label, 12, cell - 9)}</text>
 </g></g>`;
      })
      .join("");
  } else {
    const [first, ...rest] = items;
    const step = Math.max(32, lead + 10);
    const area = Math.max(160, rest.length * step);
    const split = rest.length ? Math.round(width * 0.37) : width;
    const footer = !options.hide_title || !options.hide_rank;
    height = area + (footer ? 88 : 38);
    const center = split / 2,
      mid = area / 2 + 19;
    // Roseta de imprenta detrás de la cifra principal.
    const rays = Array.from(
      { length: 32 },
      (_, i) =>
        `<path d="M0 -48v-${i % 2 ? 7 : 15}" transform="rotate(${i * 11.25})"/>`,
    ).join("");
    body = `<g transform="translate(${center} ${mid - 13})"><g stroke="${colors.iconColor}" stroke-width="1.6" opacity=".45" class="unfold">${rays}</g>
 <text class="heading" text-anchor="middle" y="14" font-size="${Math.min(45, 135 / first.display.length)}" data-testid="${first.id}">${encodeHTML(first.display)}</text>
 <text text-anchor="middle" y="84" font-size="12">${fit(first.label, 12, split - 14)}</text></g>`;
    const start = split + 8;
    const firstRow = mid - (rest.length * step) / 2;
    body += rest
      .map(
        (item, i) => `<g transform="translate(${start} ${firstRow + i * step})">
 ${i ? `<path class="rule" d="M0 0H${width - start - 22}"/>` : ""}
 <g class="reveal" style="animation-delay:${80 * i}ms">
 ${icons ? glyph(item.icon, 0, step / 2 - 8) : ""}
 <text x="${icons ? 24 : 0}" y="${step / 2 + 5}" font-size="13">${fit(item.label, 13, width - start - 126)}</text>
 <text text-anchor="end" x="${width - start - 22}" y="${step / 2 + 6}" font-size="${Math.min(17, 120 / item.display.length)}" font-weight="${weight}" data-testid="${item.id}">${encodeHTML(item.display)}</text>
 </g></g>`,
      )
      .join("");
    if (footer) {
      body += `<path class="rule" d="M22 ${height - 51}H${width - 22}"/>`;
      if (!options.hide_title) {
        body += `<text data-testid="header" x="22" y="${height - 19}" font-size="18" class="heading" style="font-family:Georgia,serif">${fit(caption, 18, width - 116)}</text>`;
      }
      if (!options.hide_rank) {
        body += `<g data-testid="rank-circle" transform="translate(${width - 53} ${height - 25})"><rect x="-32" y="-17" width="64" height="34" rx="8" fill="${colors.ringColor}" opacity=".16"/><g transform="scale(${options.rank_icon === "github" ? 0.39 : 0.76}) translate(5 -3)" fill="${colors.ringColor}" font-size="${options.rank_icon === "percentile" ? 14 : 24}" font-weight="700">${rankIcon(options.rank_icon ?? "default", rank.level, rank.percentile)}</g></g>`;
      }
    }
  }
  return canvas({
    options,
    title,
    description,
    colors,
    width,
    height,
    layout: panel ? "panel" : "portada",
    body,
  });
}
