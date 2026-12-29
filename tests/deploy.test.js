/** @jest-environment node */
import { afterEach, beforeEach, expect, it } from "@jest/globals";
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

it("arranca las cinco tarjetas con los recursos declarados en Vercel", () => {
  fs.copyFileSync("vercel.json", file);
  const config = JSON.parse(fs.readFileSync(file, "utf8"));
  const { includeFiles } = config.functions["api/*.js"];
  expect(includeFiles).toBe("src/common/languageColors.json");

  // Aísla el código del árbol de trabajo para detectar recursos omitidos.
  fs.copyFileSync("package.json", path.join(dir, "package.json"));
  fs.symlinkSync(
    path.resolve("node_modules"),
    path.join(dir, "node_modules"),
    "junction",
  );
  for (const folder of ["api", "src", "themes"]) {
    fs.cpSync(folder, path.join(dir, folder), {
      recursive: true,
      filter: (source) =>
        fs.statSync(source).isDirectory() || source.endsWith(".js"),
    });
  }
  fs.copyFileSync(includeFiles, path.join(dir, includeFiles));
  execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `
    import assert from "node:assert/strict";
    for (const name of ["index", "pin", "gist", "top-langs", "wakatime"]) {
      const {default: handler} = await import("./api/" + name + ".js");
      const svg = await handler(
        { query: { locale: "invalido" } },
        { setHeader() {}, send: (image) => image },
      );
      assert.match(svg, /data-card-error="true"/);
    }
  `,
    ],
    { cwd: dir, env: { NODE_ENV: "production" } },
  );
}, 15000);
