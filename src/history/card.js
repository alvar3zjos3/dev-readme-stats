// @ts-check
import { canvas, fit } from "../cards/canvas.js";
import { getCardColors } from "../common/color.js";
import { metrics } from "./data.js";

/** @typedef {Awaited<ReturnType<typeof import("./data.js").fetchHistory>>} Report */
/** @typedef {Partial<import("../cards/types.js").CommonOptions>&{layout?:"tendencia"|"barras"}} Style */

/**
 * @param {number[]} values Medias diarias de cada tramo.
 * @param {string} ink Color del tema.
 * @returns {string} Serie con escala propia por métrica.
 */
const spark = (values, ink) => {
  const max = Math.max(...values) || 1;
  const points = values.map((n, i) => [
    values.length === 1 ? 68 : (136 * i) / (values.length - 1),
    24 - (22 * n) / max,
  ]);
  const line = points
    .map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`)
    .join("L");
  const [x, y] = points[points.length - 1];
  return `<path class="rule" d="M0 24h136"/><path d="M${line}" class="trace" pathLength="100" stroke-dasharray="100" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="${x}" cy="${y}" r="3" fill="${ink}"/>`;
};

/**
 * @param {Report} data Dos perfiles o dos intervalos del mismo perfil.
 * @param {Style} options Diseño y paleta.
 * @returns {string} Informe de desarrollo en SVG.
 */
export const renderHistory = (data, options = {}) => {
  const { login, peer, primary, baseline, current, reference, trend } = data;
  const { layout = "tendencia", locale = "es" } = options;
  const en = locale === "en",
    bars = layout === "barras";
  const colors = getCardColors(options);
  const ink = colors.titleColor;
  const title = en ? "Development report" : "Informe de desarrollo";
  const names = en
    ? ["Commits", "PRs opened", "PR reviews", "Issues opened"]
    : ["Commits", "PR creados", "Revisiones de PR", "Incidencias creadas"];
  const who =
    current.start === reference.start
      ? "@" + peer
      : en
        ? "Previous period"
        : "Periodo anterior";
  const profiles = [current, reference].map(({ start, end }, i) => {
    const name = i ? who : "@" + login;
    return {
      text: `${name}, ${start} – ${end}`,
      svg: `<g transform="translate(${i ? 351 : 24} 0)">
 <rect x="0" y="52" width="21" height="21" rx="5" fill="${i ? colors.textColor : ink}" opacity=".17"/>
 <text x="6" y="67" font-weight="700" font-size="12">${i ? "B" : "A"}</text>
 <text x="30" y="67" font-weight="600" font-size="15">${fit(name, 15, 262)}</text>
 <text x="0" y="93" class="mono quiet" font-size="13">${start} – ${end}</text></g>`,
    };
  });
  const rows = metrics.map((key, i) => {
    const n = primary[key],
      ref = baseline[key],
      delta = n - ref;
    const signed = delta > 0 ? "+" + delta : String(delta);
    const max = Math.max(1, n, ref);
    const visual = bars
      ? `<g class="reveal"><rect width="${(136 * n) / max}" height="7" y="2" rx="3" fill="${ink}"/><rect width="${(136 * ref) / max}" height="7" y="15" rx="3" fill="${colors.textColor}" opacity=".68"/></g>`
      : spark(
          trend.map((t) => t[key]),
          ink,
        );
    return {
      text: `${names[i]} A ${n}, B ${ref}, Δ ${signed}`,
      svg: `<g transform="translate(24 ${148 + 45 * i})">
 <path class="rule" d="M0 0h624"/>
 <text y="28" font-size="14">${names[i]}</text>
 <g transform="translate(165 10)">${visual}</g>
 <g text-anchor="end" class="mono" font-size="${max > 9999999 ? 12 : 16}">
 <text x="406" y="28" class="heading" data-testid="current-${key}">${n}</text>
 <text x="515" y="28" data-testid="reference-${key}">${ref}</text>
 <text x="624" y="28" class="quiet">${signed}</text></g></g>`,
    };
  });
  const header = bars
    ? en
      ? "A / B by metric"
      : "A / B por métrica"
    : en
      ? "A · daily mean"
      : "A · media diaria";
  const body = `<text class="heading" x="24" y="32" font-size="19">${title}</text>
 <text x="648" y="31" class="mono quiet" text-anchor="end" font-size="13">${data.days} d · UTC</text>
 ${profiles.map((p) => p.svg).join("")}
 <rect x="16" y="110" width="640" height="33" rx="6" fill="${ink}" opacity=".08"/>
 <g font-size="13" font-weight="600"><text x="24" y="132">${en ? "Metric" : "Métrica"}</text><text x="189" y="132">${header}</text><g text-anchor="end"><text x="430" y="132">A</text><text x="539" y="132">B</text><text x="648" y="132">A − B</text></g></g>
 ${rows.map((row) => row.svg).join("")}`;
  const description = [...profiles, ...rows].map((row) => row.text).join(". ");
  return canvas({
    options,
    colors,
    title,
    description,
    width: 672,
    height: 338,
    layout,
    body,
  });
};
