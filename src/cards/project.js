// @ts-check
import { canvas, fit, glyph, prefix } from "./canvas.js";
import { icons } from "../common/icons.js";
import { kFormatter } from "../common/fmt.js";
import { encodeHTML } from "../common/html.js";

/**
 * @param {object} args Datos comunes a repositorios y fragmentos.
 * @param {Partial<import("./types.js").RepoCardOptions> | Partial<import("./types.js").GistCardOptions>} args.options Opciones originales.
 * @param {import("./canvas.js").Palette} args.colors Paleta validada.
 * @param {string} args.title Nombre del recurso.
 * @param {string} args.description Descripción original.
 * @param {string} args.language Lenguaje principal.
 * @param {string} args.color Color de lenguaje validado.
 * @param {number} args.stars Estrellas recibidas.
 * @param {number} args.forks Bifurcaciones.
 * @param {string} [args.badge] Estado del proyecto.
 * @param {number} args.limit Número máximo de líneas.
 * @returns {string} Ficha de repositorio o vista de editor.
 */
export function project({
  options,
  colors,
  title,
  description,
  language,
  color,
  stars,
  forks,
  badge = "",
  limit,
}) {
  const editor = options.layout === "editor";
  const width = 480,
    left = editor ? 55 : 24;
  const lines = [];
  // Dividir antes de escapar XML evita cortar entidades entre dos líneas.
  let rest = description.replace(/\s+/gu, " ").trim();
  while (rest && lines.length < limit) {
    const fragment = prefix(rest, 13, editor ? 392 : 292, editor);
    const cut =
      fragment.length < rest.length && fragment.lastIndexOf(" ") > 15
        ? fragment.lastIndexOf(" ")
        : fragment.length;
    lines.push(rest.slice(0, cut));
    rest = rest.slice(cut).trimStart();
  }
  if (rest) {
    lines[lines.length - 1] += "…";
  }
  const height = 128 + Math.max(2, lines.length) * 21;
  const floor = height - 45;
  /** @type {(x:number,y:number)=>string} */
  const stats = (x, y) => `<g transform="translate(${x} ${y})">
 ${glyph(icons.star, 0, -13)}<text font-size="15" font-weight="700" x="22">${kFormatter(stars)}</text>
 ${glyph(icons.fork, 76, -13)}<text font-size="15" font-weight="700" x="98">${kFormatter(forks)}</text></g>`;
  let body = editor
    ? `<path d="M1 43H479" class="rule"/>
 <g fill="${colors.iconColor}"><circle cx="23" cy="22" r="4"/><circle cx="37" cy="22" r="4" opacity=".65"/><circle cx="51" cy="22" r="4" opacity=".35"/></g>
 ${glyph(icons.gist, 77, 14)}
 <text class="heading mono" font-size="14" x="102" y="27" data-testid="header">${fit(title, 16, 352)}</text>
 <path class="rule" d="M42 54V${floor - 12}"/>
 <path stroke="${colors.iconColor}" stroke-width="2" d="M77 43H211" pathLength="100" stroke-dasharray="100 100" class="trace"/>
 ${stats(316, height - 18)}`
    : `<path d="M345 16V${floor - 14}" class="rule" stroke-dasharray="3 4"/>
 ${glyph(icons.contribs, 24, 24, 20)}
 <text class="heading" x="53" y="41" font-size="18" data-testid="header">${fit(title, 18, 280)}</text>
 <g transform="translate(375 27)" stroke="${colors.iconColor}" stroke-width="2.5" stroke-linecap="round">
 <path d="M0 0v48M61 0v12Q61 24 48 24H13Q0 24 0 36" pathLength="100" class="trace" stroke-dasharray="100 100"/>
 <g fill="${colors.iconColor}" class="unfold"><circle r="5"/><circle cy="48" r="5"/><circle cx="61" r="5"/></g></g>
 <g transform="translate(361 95) scale(.73)">${stats(0, 0)}</g>
 <text text-anchor="middle" x="409" y="117" class="quiet" font-size="12">${fit(badge, 12, 100)}</text>`;
  body += lines
    .map(
      (line, i) => `<g class="reveal" style="animation-delay:${90 * i}ms">
 ${editor ? `<text class="mono quiet" font-size="11" x="17" y="${69 + 21 * i}">${String(i + 1).padStart(2, "0")}</text>` : ""}
 <text class="${editor ? "mono" : ""}" font-size="13" x="${left}" y="${69 + 21 * i}">${encodeHTML(line)}</text></g>`,
    )
    .join("");
  body += `<path class="rule" d="M22 ${floor}H458"/>
 <circle cx="29" cy="${height - 23}" r="6" fill="${color}" stroke="${colors.textColor}" stroke-opacity=".25"/>
 <text font-size="13" font-weight="600" x="43" y="${height - 18}">${fit(language, 13, 245)}</text>`;
  const summary = [
    badge,
    description,
    language,
    stars +
      " " +
      (options.locale && options.locale !== "es" ? "stars" : "estrellas"),
    forks + " forks",
  ]
    .filter(Boolean)
    .join(", ");
  return canvas({
    options,
    title,
    colors,
    description: summary,
    width,
    height,
    layout: editor ? "editor" : "ficha",
    body,
  });
}
