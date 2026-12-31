// @ts-check
import { canvas, fit } from "../cards/canvas.js";
import { getCardColors } from "../common/color.js";

/** @typedef {Awaited<ReturnType<typeof import("./data.js").fetchHistory>>} History */
/** @typedef {Partial<import("../cards/types.js").CommonOptions>&{layout?:"tendencia"|"barras"}} Style */

/**
 * @param {number[]} counts Contribuciones diarias.
 * @param {number} size Días de cada grupo.
 * @returns {number[]} Media diaria de cada grupo.
 */
const buckets = (counts, size) => {
  const averages = [];
  for (let i = 0; i < counts.length; i += size) {
    const chunk = counts.slice(i, i + size);
    averages.push(chunk.reduce((a, b) => a + b, 0) / chunk.length);
  }
  return averages;
};

/**
 * @param {History} data Ambos calendarios validados.
 * @param {Style} options Diseño y paleta.
 * @returns {string} Imagen SVG.
 */
export const renderHistory = (data, options = {}) => {
  const { login, peer, days, current, reference } = data;
  const { layout = "tendencia", locale = "es" } = options;
  const en = locale === "en";
  const colors = getCardColors(options);
  const a = colors.titleColor,
    b = colors.textColor;
  const size = Math.ceil(days / 30);
  const first = buckets(current.counts, size),
    second = buckets(reference.counts, size);
  const max = Math.max(1, ...first, ...second);
  const step = 560 / first.length;
  const diff = current.total - reference.total;
  const sign = diff > 0 ? "+" : "";
  const change = reference.total
    ? `${sign}${((100 * diff) / reference.total).toLocaleString(locale, { maximumFractionDigits: 1 })}%`
    : `${sign}${diff}`;
  const title = en ? "Contribution history" : "Historial de contribuciones";
  const interval =
    size === 1
      ? en
        ? "Daily"
        : "Por día"
      : en
        ? `Daily mean / ${size}d`
        : `Media diaria / ${size} d`;
  const active = en ? "Active days" : "Días activos",
    best = en ? "Daily peak" : "Máximo diario";
  const labels = [current, reference].map((row, i) => {
    const who =
      i === 0
        ? "@" + login
        : current.start === reference.start
          ? "@" + peer
          : en
            ? "Previous period"
            : "Periodo anterior";
    const dates = `${row.start} – ${row.end}`;
    const peak = row.peak ? `${row.peak} · ${row.peakDate}` : "—";
    const summary = `${who}, ${dates}, ${row.total}. ${active} ${row.active}/${days}. ${best} ${peak}.`;
    const x = i === 0 ? 26 : 326;
    return {
      summary,
      svg: `<g transform="translate(${x} 0)">
      <path d="M0 68h19" stroke="${i === 0 ? a : b}" stroke-width="3" ${i ? 'stroke-dasharray="5 3"' : ""}/>
      <text x="27" y="72" font-size="14" font-weight="600">${fit(who, 14, 231)}</text>
      <text x="0" y="92" class="mono quiet" font-size="12">${dates}</text>
      <text x="0" y="128" class="${i ? "" : "heading"}" font-size="${row.total > 999999999 ? 24 : 32}" font-weight="700" data-testid="${i ? "reference" : "current"}-total">${row.total}</text>
      <text y="284" font-size="13">${active} · ${row.active} / ${days}</text>
      <text y="305" font-size="12" class="quiet">${best} · ${peak}</text>
    </g>`,
    };
  });
  const plots = [second, first].map((values, index) => {
    const ink = index ? a : b;
    const points = values.map((n, i) => ({
      x: 30 + step * (i + 0.5),
      y: 224 - (74 * n) / max,
    }));
    if (layout === "barras") {
      const width = Math.min(24, step * 0.36);
      return `<g class="reveal" fill="${ink}" opacity="${index ? 1 : 0.55}">${points.map(({ x, y }) => `<rect x="${x + (index ? -width - 1 : 1)}" y="${y}" width="${width}" height="${224 - y}" rx="2"/>`).join("")}</g>`;
    }
    const line = points
      .map(({ x, y }) => `${x.toFixed(2)} ${y.toFixed(2)}`)
      .join("L");
    const last = points[points.length - 1];
    return `<g stroke="${ink}" stroke-linejoin="round">
      ${index ? `<path d="M${points[0].x} 224L${line}V224Z" stroke="none" fill="${ink}" opacity=".11"/>` : ""}
      <path d="M${line}" stroke-width="${index ? 2.8 : 2}" ${index ? 'class="trace" pathLength="100" stroke-dasharray="100"' : 'stroke-dasharray="5 4" opacity=".72"'}/>
      <circle cx="${last.x}" cy="${last.y}" r="${index ? 3 : 4}" fill="${ink}"/>
    </g>`;
  });
  const body = `<text class="heading" x="26" y="32" font-size="18">${title}</text>
  <text x="594" y="32" text-anchor="end" font-weight="700" font-size="15">${change}</text>
  <path class="rule" d="M26 48H594M306 60V130M26 150H594M26 187H594M26 224H594M26 260H594M306 272V306"/>
  ${labels.map((item) => item.svg).join("")}${plots.join("")}
  <g font-size="11" class="quiet mono"><text x="26" y="244">${current.start}</text><text x="310" text-anchor="middle" y="244">${interval} · UTC</text><text x="594" text-anchor="end" y="244">${current.end}</text></g>`;
  const description = `${labels.map((item) => item.summary).join(" ")} ${en ? "Change" : "Cambio"} ${change}. ${interval} (UTC).`;
  return canvas({
    options,
    colors,
    title,
    description,
    width: 620,
    height: 324,
    layout,
    body,
  });
};
