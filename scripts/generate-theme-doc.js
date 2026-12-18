import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { themes } from "../themes/index.js";

const TARGET_FILE = new URL("../themes/README.md", import.meta.url);
const START = "<!-- THEMES:START -->";
const END = "<!-- THEMES:END -->";

const names = Object.keys(themes);
if (!names.length || !names.every((name) => /^[\w-]+$/.test(name))) {
  throw new Error("Catálogo de temas no válido");
}

// Las vistas previas son los mismos artefactos revisados que publica el flujo.
const cards = [
  ["Estadísticas", "stats"],
  ["Tarjeta de Repositorio", "pin"],
  ["Lenguajes Principales", "top-langs"],
  ["WakaTime", "wakatime"],
];
const columns = 3;
/**
 * Genera las filas de vistas previas sin duplicar la lista de temas.
 * @param {string} label Título de la sección.
 * @param {string} card Nombre de archivo sin extensión.
 * @returns {string[]} Líneas Markdown de una tarjeta.
 */
function gallery(label, card) {
  const rows = [];
  for (let i = 0; i < names.length; i += columns) {
    const cells = names
      .slice(i, i + columns)
      .map(
        (name) =>
          `\`${name}\`<br>![${label} con ${name}](../profile/themes/${name}/${card}.svg)`,
      );
    while (cells.length < columns) {
      cells.push("");
    }
    rows.push(`| ${cells.join(" | ")} |`);
  }
  return [
    `## ${label}`,
    "",
    "| | | |",
    "| :---: | :---: | :---: |",
    ...rows,
    "",
    "[↑ Volver a los temas](#temas-disponibles)",
    "",
  ];
}

const generated = [
  "## Temas disponibles",
  "",
  `Elige entre ${names.length} temas. Copia el nombre que aparece sobre cada tarjeta y añádelo a tu URL, por ejemplo \`&theme=shadow_red\`.`,
  "",
  "[Estadísticas](#estadísticas) · [Repositorios](#tarjeta-de-repositorio) · [Lenguajes](#lenguajes-principales) · [WakaTime](#wakatime) · [Personalización](../readme.md#temas)",
  "",
  "```md",
  "![Mis estadísticas](https://dev-readme-stats.vercel.app/api?username=alvar3zjos3&theme=shadow_red)",
  "```",
  "",
  "Las vistas previas son SVG guardados en el repositorio. Los mismos temas funcionan con [gists públicos](../readme.md#pin-de-gist).",
  "",
  ...cards.flatMap(([label, card]) => gallery(label, card)),
].join("\n");
const dir = new URL("./", TARGET_FILE);
if (!fs.lstatSync(dir).isDirectory()) {
  throw new Error("Directorio de temas no válido");
}
let previous;
try {
  const stat = fs.lstatSync(TARGET_FILE);
  if (!stat.isFile() || stat.nlink !== 1) {
    throw new Error("Destino de temas no válido");
  }
  previous = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
    fs.readFileSync(TARGET_FILE),
  );
} catch (error) {
  if (error.code !== "ENOENT") {
    throw error;
  }
}
const current = previous ?? `${START}\n${END}\n`;
const start = current.indexOf(START);
const end = current.indexOf(END);
if (
  start < 0 ||
  end < start ||
  start !== current.lastIndexOf(START) ||
  end !== current.lastIndexOf(END)
) {
  throw new Error(
    "Faltan delimitadores de temas, están duplicados o se encuentran invertidos",
  );
}
const newline = current.includes("\r\n") ? "\r\n" : "\n";
const next =
  current.slice(0, start + START.length) +
  newline +
  generated.replaceAll("\n", newline) +
  current.slice(end);
if (previous !== next) {
  const tmp = new URL(`.themes-${randomUUID()}.tmp`, dir);
  try {
    fs.writeFileSync(tmp, next, { flag: "wx" });
    fs.renameSync(tmp, TARGET_FILE);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}
