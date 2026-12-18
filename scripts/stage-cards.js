// Verifica los artefactos en el trabajo de lectura. Solo usa dependencias del lockfile local.
import { validateSvg, MAX_SVG_BYTES } from "../src/common/svg.js";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { themes } from "../themes/index.js";

const source = process.argv[2];
const target = "profile/themes";
const cards = ["pin.svg", "stats.svg", "top-langs.svg", "wakatime.svg"];
const names = Object.keys(themes).sort();
assert(names.length && names.every((name) => /^[\w-]+$/.test(name)));
assert(fs.lstatSync(source).isDirectory());
assert.deepEqual(fs.readdirSync(source).sort(), names);
const files = new Map();
for (const name of names) {
  const dir = path.join(source, name);
  assert(fs.lstatSync(dir).isDirectory());
  assert.deepEqual(fs.readdirSync(dir).sort(), cards);
  for (const card of cards) {
    const file = path.join(dir, card);
    const stat = fs.lstatSync(file);
    assert(stat.isFile() && stat.nlink === 1 && stat.size <= MAX_SVG_BYTES);
    const svg = new TextDecoder("utf-8", { fatal: true }).decode(
      fs.readFileSync(file),
    );
    validateSvg(svg);
    files.set(path.join(target, name, card), svg);
  }
}

// Solo se copian rutas generadas por el catálogo de confianza.
for (const dir of [
  "profile",
  target,
  ...names.map((name) => path.join(target, name)),
]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir);
  }
  assert(fs.lstatSync(dir).isDirectory());
}
const pending = new Map();
try {
  for (const [dest, svg] of files) {
    let existing;
    try {
      existing = fs.lstatSync(dest);
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }
    }
    if (existing) {
      assert(existing.isFile() && existing.nlink === 1);
      if (
        existing.size === Buffer.byteLength(svg) &&
        fs.readFileSync(dest, "utf8") === svg
      ) {
        continue;
      }
    }
    const tmp = `${dest}.${randomUUID()}.tmp`;
    pending.set(tmp, dest);
    fs.writeFileSync(tmp, svg, { flag: "wx" });
  }
  for (const [tmp, dest] of pending) {
    fs.renameSync(tmp, dest);
  }
} finally {
  for (const tmp of pending.keys()) {
    fs.rmSync(tmp, { force: true });
  }
}
console.log(`${files.size} tarjetas verificadas. ${pending.size} cambios.`);
