import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { themes } from "../themes/index.js";

const TARGET_FILE = new URL("../themes/README.md", import.meta.url);
const START = "<!-- THEMES:START -->";
const END = "<!-- THEMES:END -->";

// Flags
const REPO_CARD_LINKS_FLAG = "<!-- REPO_CARD_LINKS -->";
const STAT_CARD_LINKS_FLAG = "<!-- STATS_CARD_LINKS -->";
const LANG_CARD_LINKS_FLAG = "<!-- LANG_CARD_LINKS -->";
const WAKA_CARD_LINKS_FLAG = "<!-- WAKA_CARD_LINKS -->";

const STAT_CARD_TABLE_FLAG = "<!-- STATS_CARD_TABLE -->";
const REPO_CARD_TABLE_FLAG = "<!-- REPO_CARD_TABLE -->";
const LANG_CARD_TABLE_FLAG = "<!-- LANG_CARD_TABLE -->";
const WAKA_CARD_TABLE_FLAG = "<!-- WAKA_CARD_TABLE -->";

const THEME_TEMPLATE = `## Temas Disponibles

<!-- NO EDITE ESTE ARCHIVO DIRECTAMENTE -->

Con los temas incorporados, puedes personalizar el aspecto de la tarjeta sin hacer ninguna personalización manual.

Usa los parámetros \`?theme=NOMBRE_DEL_TEMA\` de esta forma:

\`\`\`md
[Estadísticas de GitHub de Alvarez](https://dev-readme-stats.vercel.app/api?username=alvar3zjos3&theme=shadow_red)
\`\`\`

## Estadísticas

> Estos temas funcionan con nuestras cinco tarjetas: Tarjeta de Estadísticas, Tarjeta de Repositorio, Tarjeta de Gist, Tarjeta de Lenguajes Principales y Tarjeta de WakaTime.

| | | |
| :--: | :--: | :--: |
${STAT_CARD_TABLE_FLAG}

## Tarjeta de Repositorio

> Estos temas funcionan con nuestras cinco tarjetas: Tarjeta de Estadísticas, Tarjeta de Repositorio, Tarjeta de Gist, Tarjeta de Lenguajes Principales y Tarjeta de WakaTime.

| | | |
| :--: | :--: | :--: |
${REPO_CARD_TABLE_FLAG}

## Lenguajes Principales

> Estos temas funcionan con nuestras cinco tarjetas: Tarjeta de Estadísticas, Tarjeta de Repositorio, Tarjeta de Gist, Tarjeta de Lenguajes Principales y Tarjeta de WakaTime.

| | | |
| :--: | :--: | :--: |
${LANG_CARD_TABLE_FLAG}

## WakaTime

> Estos temas funcionan con nuestras cinco tarjetas: Tarjeta de Estadísticas, Tarjeta de Repositorio, Tarjeta de Gist, Tarjeta de Lenguajes Principales y Tarjeta de WakaTime.

| | | |
| :--: | :--: | :--: |
${WAKA_CARD_TABLE_FLAG}

${STAT_CARD_LINKS_FLAG}

${REPO_CARD_LINKS_FLAG}

${LANG_CARD_LINKS_FLAG}

${WAKA_CARD_LINKS_FLAG}
`;

const EXCLUDED_FROM_STATS = ["default_repocard"];
const EXCLUDED_FROM_REPO = ["default", "white"];
const EXCLUDED_FROM_LANGS = ["default_repocard"];
const EXCLUDED_FROM_WAKA = ["default_repocard"];

// ─── Link generators ─────────────────────────────────────────────────────────

const createStatMdLink = (theme) =>
  `\n[${theme}]: https://dev-readme-stats.vercel.app/api?username=alvar3zjos3&hide=issues,prs&cache_seconds=86400&theme=${theme}`;

const createRepoMdLink = (theme) =>
  `\n[${theme}_repo]: https://dev-readme-stats.vercel.app/api/pin/?username=alvar3zjos3&repo=dev-readme-stats&cache_seconds=86400&theme=${theme}`;

const createLangMdLink = (theme) =>
  `\n[${theme}_lang]: https://dev-readme-stats.vercel.app/api/top-langs/?username=alvar3zjos3&layout=compact&cache_seconds=86400&theme=${theme}`;

const createWakaMdLink = (theme) =>
  `\n[${theme}_waka]: https://dev-readme-stats.vercel.app/api/wakatime?username=alvar3zjos3&cache_seconds=86400&theme=${theme}`;

const generateLinks = (fn) =>
  Object.keys(themes)
    .map((name) => fn(name))
    .join("");

// ─── Table generator ─────────────────────────────────────────────────────────

const createTableItem = ({ link, label, suffix }) => {
  if (!link || !label) {
    return "";
  }
  return `\`${label}\` ![${link}][${link}${suffix}]`;
};

const generateTable = ({ exclude = [], suffix }) => {
  const rows = [];
  const themesFiltered = Object.keys(themes).filter(
    (name) => !exclude.includes(name),
  );

  for (let i = 0; i < themesFiltered.length; i += 3) {
    const [one, two, three] = themesFiltered.slice(i, i + 3);
    rows.push(
      `| ${createTableItem({ link: one, label: one, suffix })} ` +
        `| ${createTableItem({ link: two, label: two, suffix })} ` +
        `| ${createTableItem({ link: three, label: three, suffix })} |`,
    );
  }

  return rows.join("\n");
};

// ─── Build README ─────────────────────────────────────────────────────────────

const buildReadme = () => {
  return THEME_TEMPLATE.split("\n")
    .map((line) => {
      if (line.includes(STAT_CARD_TABLE_FLAG)) {
        return generateTable({ exclude: EXCLUDED_FROM_STATS, suffix: "" });
      }
      if (line.includes(REPO_CARD_TABLE_FLAG)) {
        return generateTable({ exclude: EXCLUDED_FROM_REPO, suffix: "_repo" });
      }
      if (line.includes(LANG_CARD_TABLE_FLAG)) {
        return generateTable({ exclude: EXCLUDED_FROM_LANGS, suffix: "_lang" });
      }
      if (line.includes(WAKA_CARD_TABLE_FLAG)) {
        return generateTable({ exclude: EXCLUDED_FROM_WAKA, suffix: "_waka" });
      }
      if (line.includes(STAT_CARD_LINKS_FLAG)) {
        return generateLinks(createStatMdLink);
      }
      if (line.includes(REPO_CARD_LINKS_FLAG)) {
        return generateLinks(createRepoMdLink);
      }
      if (line.includes(LANG_CARD_LINKS_FLAG)) {
        return generateLinks(createLangMdLink);
      }
      if (line.includes(WAKA_CARD_LINKS_FLAG)) {
        return generateLinks(createWakaMdLink);
      }
      return line;
    })
    .join("\n");
};

const names = Object.keys(themes);
if (!names.length || !names.every((name) => /^[\w-]+$/.test(name))) {
  throw new Error("Catálogo de temas no válido");
}
const generated = buildReadme();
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
