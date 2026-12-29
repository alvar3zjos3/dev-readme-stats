/** @jest-environment node */
import { afterEach, beforeEach, expect, it } from "@jest/globals";
import { nodeFileTrace } from "@vercel/nft";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

let dir;
let file;
const run = () =>
  execFileSync(process.execPath, [path.resolve("scripts/prepare-vercel.js")], {
    cwd: dir,
    stdio: "pipe",
  });
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "deploy-"));
  file = path.join(dir, "vercel.json");
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));
it("modifica solo el límite previsto y no reescribe al repetir", () => {
  fs.copyFileSync("vercel.json", file);
  const expected = JSON.parse(fs.readFileSync(file, "utf8"));
  expected.functions["api/*.js"].maxDuration = 15;
  run();
  expect(JSON.parse(fs.readFileSync(file, "utf8"))).toEqual(expected);
  const ino = fs.statSync(file).ino;
  run();
  expect(fs.statSync(file).ino).toBe(ino);
});
it.each(["{", "{}", '{"functions":{"api/*.js":{"maxDuration":60}}}'])(
  "conserva una configuración no reconocida (%#)",
  (text) => {
    fs.writeFileSync(file, text);
    expect(run).toThrow();
    expect(fs.readFileSync(file, "utf8")).toBe(text);
    expect(fs.readdirSync(dir)).toEqual(["vercel.json"]);
  },
);
it("no modifica archivos a través de enlaces", () => {
  const original = path.join(dir, "readme.md");
  fs.copyFileSync("vercel.json", original);
  fs.symlinkSync(original, file);
  expect(run).toThrow();
  expect(fs.readFileSync(original)).toEqual(fs.readFileSync("vercel.json"));
});

it.each(["index", "pin", "gist", "top-langs", "wakatime"])(
  "arranca %s solo con las dependencias detectadas por Vercel",
  async (name) => {
    const entry = `api/${name}.js`;
    const { fileList } = await nodeFileTrace([entry]);
    expect(fileList.has("src/common/languageColors.json")).toBe(true);
    for (const source of fileList) {
      const target = path.join(dir, source);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(source, target);
    }
    execFileSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `
          import assert from "node:assert/strict";
          import handler from "./${entry}";
          const svg = await handler(
            { query: { locale: "invalido" } },
            { setHeader() {}, send: (image) => image },
          );
          assert.match(svg, /data-card-error="true"/);
        `,
      ],
      { cwd: dir, env: { NODE_ENV: "production" } },
    );
  },
  15000,
);
