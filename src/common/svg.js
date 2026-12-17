import { SaxesParser } from "saxes";
export const MAX_SVG_BYTES = 2_000_000;
const elements = new Set([
  "svg",
  "g",
  "defs",
  "mask",
  "linearGradient",
  "stop",
  "rect",
  "path",
  "circle",
  "text",
  "title",
  "desc",
  "style",
  "tspan",
]);
const unsafeCss = /@import|url\s*\((?!#[\w-]+\))|expression\s*\(|\\/i;

// El motor web también devuelve tarjetas de error como HTTP 200.
/**
 * Comprueba el XML, sus referencias y los marcadores propios del motor.
 * @param {string} svg Documento recibido.
 * @param {number} status Estado HTTP del origen.
 */
export function validateSvg(svg, status = 200) {
  const invalid = new Error(
    "SVG no válido o tarjeta de error. Comprueba los datos, los permisos del token y los límites de la API.",
  );
  if (
    status !== 200 ||
    typeof svg !== "string" ||
    !svg.trim() ||
    Buffer.byteLength(svg) > MAX_SVG_BYTES
  ) {
    throw invalid;
  }
  const parser = new SaxesParser({ xmlns: true });
  let root = false;
  let body = false;
  let style = false;
  let css = "";
  parser.on("doctype", () => {
    throw invalid;
  });
  parser.on("processinginstruction", () => {
    throw invalid;
  });
  parser.on("cdata", () => {
    throw invalid;
  });
  parser.on("opentag", (tag) => {
    if (
      (!root && tag.name !== "svg") ||
      tag.uri !== "http://www.w3.org/2000/svg" ||
      !elements.has(tag.name)
    ) {
      throw invalid;
    }
    root = true;
    for (const { name, value } of Object.values(tag.attributes)) {
      if (
        /^(on|href$|xlink:|xml:base$|data-card-error$)/i.test(name) ||
        (name === "data-testid" && value === "message") ||
        ([
          "fill",
          "stroke",
          "mask",
          "style",
          "filter",
          "clip-path",
          "cursor",
          "marker-start",
          "marker-mid",
          "marker-end",
        ].includes(name) &&
          unsafeCss.test(value)) ||
        (/\b(?:NaN|Infinity)\b/.test(value) && name !== "data-testid")
      ) {
        throw invalid;
      }
      if (
        tag.name === "g" &&
        name === "data-testid" &&
        value === "main-card-body"
      ) {
        body = true;
      }
    }
    if (style) {
      throw invalid;
    }
    style = tag.name === "style";
  });
  parser.on("text", (value) => {
    if (style) {
      css += value;
    }
  });
  parser.on("closetag", () => {
    if (style && unsafeCss.test(css)) {
      throw invalid;
    }
    css = "";
    style = false;
  });
  try {
    parser.write(svg).close();
  } catch {
    throw invalid;
  }
  if (!body) {
    throw invalid;
  }
}
