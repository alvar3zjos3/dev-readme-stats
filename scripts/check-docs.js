import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import GithubSlugger from "github-slugger";
import { load } from "js-yaml";
import { validOptions } from "../src/common/options.js";
import { availableLocales } from "../src/translations.js";
import { themes } from "../themes/index.js";

const read = (file) => readFileSync(file, "utf8");
const tracked = new Set(
  execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
    .split("\0")
    .filter(Boolean),
);
const docs = [...tracked].filter((file) => file.endsWith(".md"));
const scripts = JSON.parse(read("package.json")).scripts;
// GitHub conserva tildes y elimina los emojis de los títulos al crear anclas.
const anchors = new Map(
  docs.map((file) => {
    const slugger = new GithubSlugger();
    const text = read(file).replace(/```[^\n]*\n[\s\S]*?```/g, "");
    return [
      file,
      new Set([
        ...Array.from(text.matchAll(/^#+ (.+)$/gm), ([, title]) =>
          slugger.slug(title),
        ),
        ...Array.from(
          text.matchAll(/<a (?:id|name)="([^"]+)"/g),
          ([, id]) => id,
        ),
      ]),
    ];
  }),
);
let linkCount = 0;
for (const file of docs) {
  const text = read(file);
  assert.doesNotMatch(
    text,
    /dev-readme-stats\/(?:blob\/|raw\/)?master\/profile\/themes\//,
  );
  for (const [, command] of text.matchAll(/\bnpm run ([a-z0-9:-]+)/gi)) {
    assert(
      Object.hasOwn(scripts, command),
      `${file} invoca un script desconocido: ${command}`,
    );
  }
  for (const [, markdown, html] of text
    .replace(/`[^`\n]+`/g, "")
    .matchAll(/\]\(([^)\s]+)\)|\b(?:src|srcset|href)="([^"]+)"/g)) {
    const url = markdown ?? html;
    if (!url || url.startsWith("https://")) {
      continue;
    }
    const [relative, anchor] = url.split("#");
    const target = relative
      ? path.join(path.dirname(file), decodeURIComponent(relative))
      : file;
    assert(tracked.has(target), `Enlace roto en ${file}: ${url}`);
    if (anchor) {
      assert(
        anchors.get(target)?.has(decodeURIComponent(anchor)),
        `Ancla obsoleta en ${file}: ${url}`,
      );
    }
    linkCount++;
  }
}
const readme = read("readme.md");
for (const [, snippet] of readme.matchAll(/^```md\n([\s\S]*?)^```$/gm)) {
  for (const line of snippet.trim().split("\n")) {
    assert.match(
      line,
      /^\[?!\[[^\]]+\]\(https:\/\/dev-readme-stats\.vercel\.app\/api/,
      "El ejemplo debe insertar una imagen Markdown",
    );
  }
}
const names = Object.keys(themes);
assert(readme.includes(availableLocales.join(", ")));
assert(readme.includes(`${names.length} temas`));
const gallery = read("themes/README.md");
assert.doesNotMatch(
  gallery.replace(/```[\s\S]*?```/g, ""),
  /!\[[^\]]*\]\(https:\/\/dev-readme-stats\.vercel\.app\/api/,
  "Usa enlaces en la galería para evitar la carga simultánea de todas las tarjetas",
);
const links = Array.from(
  gallery.matchAll(
    /\[(?:`([\w-]+)`)\]\((https:\/\/dev-readme-stats\.vercel\.app\/api[^)]+)\)/g,
  ),
  ([, name, link]) => {
    const url = new URL(link);
    const params = url.searchParams;
    assert.equal(params.get("username"), "alvar3zjos3");
    assert.equal(params.get("theme"), name);
    if (url.pathname === "/api/pin") {
      assert.equal(params.get("repo"), "dev-readme-stats");
      assert.equal(params.get("show_owner"), "true");
    }
    return [url.pathname, name];
  },
);
assert(
  ![...tracked].some((file) => file.startsWith("profile/themes/")),
  "No se deben versionar los SVG generados",
);
const cards = ["stats", "pin", "top-langs", "wakatime"];
assert.deepEqual(
  links,
  cards.flatMap((card) =>
    names.map((name) => [card === "stats" ? "/api" : `/api/${card}`, name]),
  ),
);
const examples = new Set();
const routes = new Map([
  ["/api", "stats"],
  ["/api/history", "history"],
  ["/api/top-langs", "top-langs"],
  ["/api/pin", "pin"],
  ["/api/gist", "gist"],
  ["/api/wakatime", "wakatime"],
]);
let queries = 0;
for (const [link] of [readme, gallery]
  .join("\n")
  .matchAll(
    /https:\/\/dev-readme-stats\.vercel\.app\/api(?:\/[\w-]+)*\?[^\s)"'<>`]+/g,
  )) {
  const { pathname, searchParams } = new URL(link.replaceAll("&amp;", "&"));
  if (pathname === "/api/status/up") {
    assert.equal(searchParams.get("type"), "json");
    continue;
  }
  const card = routes.get(pathname);
  assert(card, `Ruta no válida: ${link}`);
  const query = Object.fromEntries(searchParams);
  assert.equal(
    Object.keys(query).length,
    searchParams.size,
    `Parámetro duplicado: ${link}`,
  );
  if (card === "history" && query.v !== undefined) {
    assert.match(query.v, /^\d+\.\d+\.\d+$/);
    delete query.v;
  }
  assert(validOptions(card, query), `Ejemplo no válido: ${link}`);
  if (card === "gist") {
    assert.match(query.id, /^[a-f0-9]+$/i);
  } else {
    assert(query.username);
  }
  if (card === "pin") {
    assert(query.repo);
  }
  if (query.theme !== undefined) {
    assert(Object.hasOwn(themes, query.theme), link);
  }
  if (query.locale !== undefined) {
    assert(availableLocales.includes(query.locale), link);
  }
  examples.add(card);
  queries++;
}
assert.deepEqual(examples, new Set([...cards, "gist", "history"]));
for (const file of readdirSync(".github/workflows").filter((file) =>
  /\.ya?ml$/.test(file),
)) {
  const workflow = load(read(`.github/workflows/${file}`));
  assert(workflow.permissions && workflow.permissions !== "write-all", file);
  assert(!Object.hasOwn(workflow.on, "pull_request_target"), file);
  if (workflow.on.workflow_run) {
    assert.deepEqual(workflow.on.workflow_run.workflows, [
      load(read(".github/workflows/test.yml")).name,
    ]);
    assert.deepEqual(workflow.permissions, {});
  }
  for (const job of Object.values(workflow.jobs)) {
    assert(job.permissions !== "write-all", file);
    for (const step of job.steps ?? []) {
      if (step.uses) {
        assert.match(step.uses, /@[a-f0-9]{40}$/);
        if (workflow.on.workflow_run) {
          assert.match(
            step.uses,
            /^(actions\/labeler|step-security\/harden-runner)@/,
          );
        }
      }
    }
  }
}
console.log(
  `${docs.length} documentos, ${linkCount} enlaces internos, ${links.length} tarjetas y ${queries} ejemplos de ${examples.size} rutas verificados.`,
);
