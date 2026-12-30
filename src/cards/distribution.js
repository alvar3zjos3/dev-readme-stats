// @ts-check
import { canvas, fit, heading } from "./canvas.js";
/** @typedef {{name:string,color:string,percent:number,value:string}} Segment */

/**
 * Partición binaria por peso. Las áreas se calculan antes de dibujar las juntas.
 * @param {Segment[]} list Lenguajes ordenados por tamaño.
 * @param {number} x Origen horizontal.
 * @param {number} y Origen vertical.
 * @param {number} w Ancho disponible.
 * @param {number} h Alto disponible.
 * @returns {string} Mapa proporcional.
 */
function tiles(list, x, y, w, h) {
  if (list.length === 1) {
    const [{ color, name, value }] = list;
    const caption =
      w > 78 && h > 50
        ? `<text x="${x + 10}" y="${y + h - 29}" font-size="12" font-weight="700">${fit(name, 12, w - 20)}</text><text x="${x + 10}" y="${y + h - 11}" font-size="11">${fit(value, 11, w - 20)}</text>`
        : "";
    return `<g class="unfold"><title>${fit(name, 12, 512)} · ${fit(value, 12, 512)}</title><rect x="${x + 2}" y="${y + 2}" width="${Math.max(0, w - 4)}" height="${Math.max(0, h - 4)}" rx="6" fill="${color}" fill-opacity=".29" stroke="${color}" stroke-opacity=".68"/>${caption}</g>`;
  }
  const total = list.reduce((sum, item) => sum + item.percent, 0);
  let count = 1,
    weight = list[0].percent;
  while (count < list.length - 1 && weight < total / 2) {
    weight += list[count++].percent;
  }
  const ratio = weight / total,
    a = list.slice(0, count),
    b = list.slice(count);
  return w >= h
    ? tiles(a, x, y, w * ratio, h) +
        tiles(b, x + w * ratio, y, w * (1 - ratio), h)
    : tiles(a, x, y, w, h * ratio) +
        tiles(b, x, y + h * ratio, w, h * (1 - ratio));
}

/**
 * @param {object} args Datos de la distribución.
 * @param {Segment[]} args.items Lenguajes visibles y sus valores formateados.
 * @param {Partial<import("./types.js").TopLangOptions> | Partial<import("./types.js").WakaTimeOptions>} args.options Opciones originales.
 * @param {import("./canvas.js").Palette} args.colors Paleta validada.
 * @param {string} args.title Título localizado.
 * @param {string} args.empty Mensaje para una lista vacía.
 * @returns {string} Mapa de áreas o esferas de tiempo.
 */
export function distribution({ items, options, colors, title, empty }) {
  const atlas = options.layout === "atlas",
    hidden = options.hide_progress;
  const width = Math.max(420, options.card_width ?? 510);
  const top = options.hide_title ? 18 : 62;
  const step = atlas
    ? 27
    : Math.max(
        26,
        Number(("line_height" in options && options.line_height) || 28),
      );
  let body = options.hide_title
    ? ""
    : heading(options.custom_title ?? title, width);
  let height = top + 54;
  if (items.length === 0) {
    body += `<text class="quiet" x="22" y="${top + 21}" font-size="14">${fit(empty, 14, width - 44)}</text>`;
  } else {
    const chart = atlas && !hidden ? 144 : 0;
    if (chart) {
      body += tiles(items, 20, top, width - 40, chart - 8);
    }
    const columns = atlas && width >= 480 ? 2 : 1;
    const start = atlas || hidden ? 22 : 194;
    const span = (width - start - 22) / columns;
    const groupHeight = Math.max(170, Math.min(6, items.length) * step);
    height =
      top +
      chart +
      (atlas || hidden
        ? Math.ceil(items.length / columns) * step
        : Math.ceil(items.length / 6) * groupHeight) +
      16;
    body += items
      .map(({ name, value, color, percent }, i) => {
        const index = i % 6,
          block = Math.floor(i / 6);
        const count = Math.min(6, items.length - block * 6);
        const center = top + (block + 0.5) * groupHeight;
        const radius = 73 - index * 11;
        const x = start + (i % columns) * span;
        const y =
          atlas || hidden
            ? top + chart + (Math.floor(i / columns) + 0.5) * step
            : center + (index - (count - 1) / 2) * step;
        const end = span - (columns === 2 && i % 2 === 0 ? 18 : 0);
        const arc =
          atlas || hidden
            ? ""
            : `<g transform="translate(101 ${center}) rotate(-90)" stroke-width="8">
 <circle r="${radius}" stroke="${colors.textColor}" opacity=".09"/>
 <circle r="${radius}" class="trace" pathLength="100" stroke="${color}" stroke-dasharray="${percent} 100" style="animation-delay:${index * 80}ms"/>
 </g>`;
        return `${arc}<g transform="translate(${x} ${y})"><g class="reveal" style="animation-delay:${index * 75}ms">
 <rect x="0" y="-5" width="10" height="10" rx="${atlas ? 2 : 5}" fill="${color}" stroke="${colors.textColor}" stroke-opacity=".22"/>
 <text x="18" y="4" font-size="13" font-weight="600">${fit(name, 13, end - (hidden && atlas ? 22 : 126))}</text>
 ${hidden && atlas ? "" : `<text class="mono" text-anchor="end" x="${end}" y="4" font-size="12">${fit(value, 12, 100)}</text>`}
 </g></g>`;
      })
      .join("");
  }
  const description =
    items
      .map(({ name, value }) => (hidden && atlas ? name : name + " " + value))
      .join(", ") || empty;
  return canvas({
    options,
    title,
    colors,
    description,
    width,
    height,
    layout: atlas ? "atlas" : "ciclos",
    body,
  });
}
