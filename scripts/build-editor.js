import { copyFile, mkdir, writeFile } from "node:fs/promises";
import metadata from "../package.json" with { type: "json" };
import { availableLocales } from "../src/translations.js";
import { themes } from "../themes/index.js";

const branches = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 145" fill="none">
  <defs>
    <linearGradient id="line" gradientUnits="userSpaceOnUse" x1="10" x2="554"><stop stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient>
    <pattern id="grid" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="9" cy="9" r="1" fill="#fff" opacity=".14"/></pattern>
    <g id="commit" stroke-width="2" fill="#111"><circle r="6"/></g>
  </defs>
  <rect x="162" y="5" width="421" height="135" fill="url(#grid)"/>
  <g stroke-width="2">
    <path d="M10 72H554" stroke="url(#line)"/>
    <g stroke="#858585">
      <path d="M162 72C198 72 188 27 225 27H370C409 27 396 72 432 72"/>
      <use href="#commit" x="225" y="27"/><use href="#commit" x="297" y="27"/><use href="#commit" x="369" y="27"/>
    </g>
    <g stroke="#666">
      <path d="M270 72C306 72 296 117 333 117H441C477 117 468 72 504 72"/>
      <use href="#commit" x="333" y="117"/><use href="#commit" x="441" y="117"/>
    </g>
    <g stroke="#dedede">
      <use href="#commit" x="162" y="72"/><use href="#commit" x="270" y="72"/><use href="#commit" x="360" y="72"/>
      <use href="#commit" x="432" y="72"/><use href="#commit" x="504" y="72"/>
    </g>
  </g>
  <circle cx="558" cy="72" r="14" stroke="#fff" opacity=".45"/><circle cx="558" cy="72" r="7" fill="#fff"/>
</svg>`;

const output = new URL("../public/", import.meta.url);
await mkdir(output, { recursive: true });
for (const name of [
  "index.html",
  "style.css",
  "app.js",
  "model.js",
  "studio.js",
]) {
  await copyFile(
    new URL(`../web/${name}`, import.meta.url),
    new URL(name, output),
  );
}
await mkdir(new URL("src/history/", output), { recursive: true });
await copyFile(
  new URL("../src/history/period.js", import.meta.url),
  new URL("src/history/period.js", output),
);
const catalog = {
  version: metadata.version,
  locales: availableLocales,
  themes,
};
await writeFile(new URL("catalog.json", output), JSON.stringify(catalog));
await writeFile(new URL("ramas.svg", output), branches);
