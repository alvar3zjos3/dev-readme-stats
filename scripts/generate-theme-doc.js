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
  ["Repositorio", "pin"],
  ["Lenguajes", "top-langs"],
  ["WakaTime", "wakatime"],
];
const rows = names.map((name) => {
  const images = cards.map(
    ([label, card]) =>
      `![${label} con ${name}](../profile/themes/${name}/${card}.svg)`,
  );
  return ["| `" + name + "`", ...images, ""].join(" | ").trimEnd();
});
const generated = [
  "## Temas disponibles",
  "",
  "Esta [galería](../readme.md#temas) usa las tarjetas guardadas en el repositorio. Los datos corresponden a la última actualización aceptada.",
  "",
  "Usa por ejemplo `theme=shadow_red`. Los gists también admiten temas, aunque el catálogo estático solo incluye los cuatro tipos de la tabla.",
  "",
  `| Tema | ${cards.map(([label]) => label).join(" | ")} |`,
  "| --- | --- | --- | --- | --- |",
  ...rows,
  "",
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
