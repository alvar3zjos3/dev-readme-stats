import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { validateSvg } from "../src/common/svg.js";
import { load } from "js-yaml";
import { pathToFileURL } from "node:url";

const yaml = (file) => load(fs.readFileSync(file, "utf8"));
const readme = fs.readFileSync("readme.md");
const markdown = readme.toString("utf8");
const [sampleStep] = load(markdown.split("```yaml\n")[1].split("```")[0]);
const [, ref] = sampleStep.uses.match(
  /^alvar3zjos3\/dev-readme-stats-action@([a-f0-9]{40})$/,
);
if (process.argv[2] === "--ref") {
  console.log(`sha=${ref}`);
} else {
  const producer = path.resolve(process.argv[2]);
  const manifest = yaml(path.join(producer, "action.yml"));
  assert.equal(
    execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: producer,
      encoding: "utf8",
    }).trim(),
    ref,
  );
  assert.equal(manifest.runs.using, "composite");
  assert.equal(
    manifest.outputs.path.value,
    "${{ steps.generate.outputs.path }}",
  );
  for (const [key, def] of Object.entries(manifest.inputs)) {
    if (def.required) {
      assert(Object.hasOwn(sampleStep.with, key));
    }
  }
  // El ejemplo pertenece a la versión fijada, con su propio catálogo.
  const { themes } = await import(
    pathToFileURL(
      path.join(producer, "node_modules/dev-readme-stats/themes/index.js"),
    ).href
  );
  const designs = {
    stats: "panel",
    history: "tendencia",
    "top-langs": "atlas",
    pin: "ficha",
    wakatime: "ciclos",
  };
  const cards = Object.keys(designs);
  assert(
    markdown.includes(
      `dev-readme-stats-action/blob/${ref}/README.md#inicio-rápido`,
    ),
  );
  assert.equal(sampleStep.id, "tarjeta");
  assert.equal(sampleStep.with.path, "profile/stats.svg");
  for (const key of Object.keys(sampleStep.with)) {
    assert(Object.hasOwn(manifest.inputs, key));
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "integration-"));
  const workspace = path.join(tmp, "render");
  const artifact = path.join(workspace, "profile/themes");
  const output = path.join(tmp, "output");
  const requests = path.join(tmp, "requests");
  const run = (args, cwd, env = {}) =>
    execFileSync(process.execPath, args, {
      cwd,
      env,
      timeout: 30000,
      encoding: "utf8",
      stdio: "pipe",
    });
  try {
    fs.mkdirSync(workspace);
    fs.writeFileSync(path.join(workspace, "readme.md"), readme);
    const invoke = (inputs) => {
      fs.writeFileSync(output, "");
      run(
        [
          "--import",
          path.join(producer, "tests/mock-http.js"),
          path.join(producer, "index.js"),
        ],
        workspace,
        {
          GITHUB_ACTIONS: "true",
          GITHUB_WORKSPACE: workspace,
          GITHUB_REPOSITORY_OWNER: "dev",
          GITHUB_OUTPUT: output,
          MOCK_LOG: requests,
          PAT_1: "fixture",
          ...Object.fromEntries(
            Object.entries(inputs).map(([key, value]) => [
              `INPUT_${key.toUpperCase()}`,
              value,
            ]),
          ),
        },
      );
    };
    for (const card of cards) {
      invoke({
        card,
        all_themes: "true",
        options:
          "layout=" +
          designs[card] +
          (card === "pin" ? "&repo=dev-readme-stats&show_owner=true" : ""),
      });
      assert.match(
        fs.readFileSync(output, "utf8"),
        /^path<<.*\nprofile\/themes\n/,
      );
    }
    assert.equal(
      fs.readFileSync(requests, "utf8"),
      "request\n".repeat(cards.length),
    );
    assert.deepEqual(
      fs.readdirSync(artifact).sort(),
      Object.keys(themes).sort(),
    );
    invoke(sampleStep.with);
    assert.match(
      fs.readFileSync(output, "utf8"),
      /^path<<.*\nprofile\/stats\.svg\n/,
    );
    const single = fs.readFileSync(
      path.join(workspace, sampleStep.with.path),
      "utf8",
    );
    assert.match(single, /<title id="titleId">[^<]+<\/title>/);
    assert.equal(
      single,
      fs.readFileSync(path.join(artifact, "radical/stats.svg"), "utf8"),
    );
    const expected = cards.map((card) => `${card}.svg`).sort();
    let count = 0;
    for (const theme of Object.keys(themes)) {
      const dir = path.join(artifact, theme);
      assert(fs.lstatSync(dir).isDirectory());
      assert.deepEqual(fs.readdirSync(dir).sort(), expected);
      for (const file of expected) {
        const svg = path.join(dir, file);
        assert(fs.lstatSync(svg).isFile());
        const content = fs.readFileSync(svg, "utf8");
        validateSvg(content);
        const card = path.basename(file, ".svg");
        assert(content.includes(`data-layout="${designs[card]}"`));
        count++;
      }
    }
    assert.deepEqual(
      fs.readFileSync(path.join(workspace, "readme.md")),
      readme,
    );
    console.log(`${count} tarjetas validadas en un directorio temporal.`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
