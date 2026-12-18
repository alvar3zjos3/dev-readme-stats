import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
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
let linkCount = 0;
for (const file of docs) {
  const text = read(file);
  for (const [, command] of text.matchAll(/\bnpm run ([a-z0-9:-]+)/gi)) {
    assert(
      Object.hasOwn(scripts, command),
      `${file} invoca un script desconocido: ${command}`,
    );
  }
  for (const [, markdown, html] of text.matchAll(
    /\]\(([^)\s]+)\)|\b(?:src|srcset)="([^"]+)"/g,
  )) {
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
      const headings = [...read(target).matchAll(/^#+ (.+)$/gm)].map(
        ([, heading]) => heading.toLowerCase().replaceAll(" ", "-"),
      );
      assert(headings.includes(anchor), `Ancla obsoleta en ${file}: ${anchor}`);
    }
    linkCount++;
  }
}
const readme = read("readme.md");
const names = Object.keys(themes);
assert(readme.includes(availableLocales.join(", ")));
assert(readme.includes(`${names.length} temas`));
const gallery = read("themes/README.md");
const links = [
  ...gallery.matchAll(/\.\.\/profile\/themes\/[\w-]+\/[\w-]+\.svg/g),
].map(([link]) => link);
const cards = ["stats", "pin", "top-langs", "wakatime"];
assert.deepEqual(
  links,
  names.flatMap((name) =>
    cards.map((card) => `../profile/themes/${name}/${card}.svg`),
  ),
);
const examples = new Set();
for (const [link] of readme.matchAll(
  /https:\/\/dev-readme-stats\.vercel\.app\/api[^\s)]+/g,
)) {
  const { pathname, searchParams } = new URL(link);
  const card = pathname.split("/")[2] || "stats";
  assert(
    validOptions(card, Object.fromEntries(searchParams)),
    `Ejemplo no válido: ${link}`,
  );
  assert(searchParams.has(card === "gist" ? "id" : "username"));
  if (card === "pin") {
    assert(searchParams.has("repo"));
  }
  if (searchParams.has("theme")) {
    assert(Object.hasOwn(themes, searchParams.get("theme")));
  }
  examples.add(card);
}
assert.deepEqual(examples, new Set([...cards, "gist"]));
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
  `${docs.length} documentos, ${linkCount} enlaces internos, ${links.length} tarjetas y ${examples.size} rutas verificadas.`,
);
