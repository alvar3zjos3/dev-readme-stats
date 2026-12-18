import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { load } from "js-yaml";
import { themes } from "../themes/index.js";

const yaml = (file) => load(fs.readFileSync(file, "utf8"));
const workflow = yaml(".github/workflows/update-stats.yml");
const { jobs } = workflow;
assert.deepEqual(workflow.permissions, {});
assert(workflow.on.schedule.length > 0);
assert(jobs.generate.if.includes("default_branch"));
const step = jobs.generate.steps.find((s) => s.id === "cards");
const [, ref] = step.uses.match(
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
  for (const key of Object.keys(step.with)) {
    assert(Object.hasOwn(manifest.inputs, key));
  }
  for (const [key, def] of Object.entries(manifest.inputs)) {
    if (def.required) {
      assert(Object.hasOwn(step.with, key));
    }
  }
  assert.equal(step.with.card, "${{ matrix.card }}");
  assert.equal(step.with.all_themes, "true");
  assert.equal(
    step.with.options,
    "${{ matrix.card == 'pin' && 'repo=dev-readme-stats&show_owner=true' || '' }}",
  );
  assert.equal(
    step.with.token,
    "${{ github.event_name != 'pull_request' && matrix.card == 'stats' && secrets.STATS_TOKEN || github.token }}",
  );
  assert.deepEqual(jobs.generate.permissions, { contents: "read" });
  assert.deepEqual(jobs.create_pr.permissions, {
    contents: "write",
    "pull-requests": "write",
  });
  assert.equal(jobs.verify.needs, "generate");
  assert.deepEqual(jobs.verify.permissions, { contents: "read" });
  assert.equal(jobs.create_pr.needs, "verify");
  assert(jobs.create_pr.if.includes("github.event_name != 'pull_request'"));
  assert(jobs.create_pr.if.includes("default_branch"));
  assert.equal(jobs.verify.steps.at(-1).with.name, "verified");
  assert.equal(jobs.create_pr.steps.at(-2).with.name, "verified");
  assert.equal(jobs.create_pr.steps.at(-2).with.path, "profile/themes/");
  assert.equal(
    jobs.generate.steps.at(-1).with.path,
    "${{ steps.cards.outputs.path }}/",
  );
  assert.equal(
    jobs.create_pr.steps.at(-1).with["add-paths"],
    "profile/themes/*/*.svg",
  );
  const cards = jobs.generate.strategy.matrix.card;
  assert.deepEqual(cards, ["stats", "top-langs", "pin", "wakatime"]);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "integration-"));
  const stage = path.resolve("scripts/stage-cards.js");
  const readme = fs.readFileSync("readme.md");
  const markdown = readme.toString("utf8");
  const [sampleStep] = load(markdown.split("```yaml\n")[1].split("```")[0]);
  assert.equal(
    sampleStep.uses,
    step.uses,
    "El ejemplo y update-stats.yml deben invocar el mismo SHA.",
  );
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
  const previews = Array.from(
    markdown.matchAll(
      /(?:src="|!\[[^\]]*\]\()\.\/profile\/themes\/([\w-]+)\/([\w-]+)\.svg/g,
    ),
    ([, theme, card]) => ({ theme, card }),
  );
  assert.deepEqual(new Set(previews.map(({ card }) => card)), new Set(cards));
  for (const { theme } of previews) {
    assert(Object.hasOwn(themes, theme));
  }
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
    for (const dir of [tmp, workspace]) {
      fs.writeFileSync(path.join(dir, "readme.md"), readme);
    }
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
        all_themes: step.with.all_themes,
        options: card === "pin" ? "repo=dev-readme-stats&show_owner=true" : "",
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
    const report = run([stage, artifact], tmp);
    assert(
      report.startsWith(String(Object.keys(themes).length * cards.length)),
    );
    const sample = path.join(tmp, "profile/themes/default/stats.svg");
    const previous = fs.readFileSync(sample);
    const unchanged = fs.statSync(sample).ino;
    assert.match(run([stage, artifact], tmp), / 0 cambios\./);
    assert.equal(fs.statSync(sample).ino, unchanged);
    const broken = path.join(artifact, "default/stats.svg");
    fs.writeFileSync(
      broken,
      '<svg xmlns="http://www.w3.org/2000/svg"><g data-testid="main-card-body"><text></g></svg>',
    );
    assert.throws(() => run([stage, artifact], tmp));
    assert.deepEqual(fs.readFileSync(sample), previous);
    fs.writeFileSync(broken, previous);
    const missing = path.join(artifact, "white/pin.svg");
    fs.unlinkSync(missing);
    assert.throws(() => run([stage, artifact], tmp));
    assert.deepEqual(fs.readFileSync(sample), previous);
    assert.equal(fs.statSync(sample).ino, unchanged);
    for (const dir of [tmp, workspace]) {
      assert.deepEqual(fs.readFileSync(path.join(dir, "readme.md")), readme);
    }
    console.log(
      `${ref} · ${report.trim()} ${cards.length} lotes y un ejemplo individual con datos simulados.`,
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
