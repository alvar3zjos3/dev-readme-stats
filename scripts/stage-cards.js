// Se ejecuta en el job de publicación, sin instalar dependencias del artefacto.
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
    assert(stat.isFile() && stat.size <= 2_000_000);
    const svg = fs.readFileSync(file, "utf8");
    assert(
      /^\s*<svg\b[\s\S]*<\/svg>\s*$/.test(svg) &&
        svg.includes('data-testid="main-card-body"'),
    );
    assert(
      !/data-card-error|data-testid="message"|<script\b|<foreignObject\b|\son\w+\s*=|<!DOCTYPE/i.test(
        svg,
      ),
    );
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
for (const [dest, svg] of files) {
  const tmp = `${dest}.${randomUUID()}.tmp`;
  try {
    fs.writeFileSync(tmp, svg, { flag: "wx" });
    fs.renameSync(tmp, dest);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}
console.log(`${files.size} tarjetas verificadas y preparadas.`);
