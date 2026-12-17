/** @jest-environment node */
import { afterEach, beforeEach, expect, it } from "@jest/globals";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";

let dir;
let target;
const start = "<!-- THEMES:START -->";
const end = "<!-- THEMES:END -->";
const run = () =>
  execFileSync(process.execPath, ["scripts/generate-theme-doc.js"], {
    cwd: dir,
    stdio: "pipe",
  });
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "themes-"));
  target = path.join(dir, "themes/README.md");
  fs.mkdirSync(path.join(dir, "themes"));
  fs.mkdirSync(path.join(dir, "scripts"));
  fs.writeFileSync(path.join(dir, "package.json"), '{"type":"module"}');
  fs.writeFileSync(path.join(dir, "README.md"), "Original 🚀");
  for (const file of ["scripts/generate-theme-doc.js", "themes/index.js"]) {
    fs.copyFileSync(file, path.join(dir, file));
  }
});
afterEach(() => {
  try {
    expect(fs.readFileSync(path.join(dir, "README.md"), "utf8")).toBe(
      "Original 🚀",
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

it("crea el documento de temas una vez y conserva el inode en la segunda ejecución", () => {
  run();
  const first = fs.readFileSync(target);
  expect(first).toEqual(fs.readFileSync("themes/README.md"));
  const inode = fs.statSync(target).ino;
  run();
  expect(fs.statSync(target).ino).toBe(inode);
  expect(fs.readFileSync(target)).toEqual(first);
});

it("solo reemplaza el interior y conserva BOM, CRLF y texto circundante", () => {
  const prefix = `\uFEFFHola 🚀\r\n${start}`;
  const suffix = `${end}\r\nfin`;
  fs.writeFileSync(target, `${prefix}\r\nanterior\r\n${suffix}`);
  run();
  const next = fs.readFileSync(target, "utf8");
  expect(next.startsWith(prefix + "\r\n## Temas")).toBe(true);
  expect(next.endsWith(suffix)).toBe(true);
  expect(next).not.toContain("anterior");
  expect(next).not.toMatch(/(?<!\r)\n/);
});

it.each([
  "",
  "sin marcadores",
  start,
  end,
  end + start,
  start + start + end,
  start + end + end,
])("no toca un documento ambiguo %s", (text) => {
  fs.writeFileSync(target, text);
  expect(run).toThrow();
  expect(fs.readFileSync(target, "utf8")).toBe(text);
});

it("no sigue un enlace al README raíz", () => {
  fs.symlinkSync("../README.md", target);
  expect(run).toThrow();
});
