import { copyFile, mkdir, writeFile } from "node:fs/promises";
import metadata from "../package.json" with { type: "json" };
import { availableLocales } from "../src/translations.js";
import { themes } from "../themes/index.js";

// Relieve decorativo. Se dibuja una sola vez durante la compilación.
const landscape = () => {
  const paths = [];
  const face = (shade, path) => {
    const tone = Math.round(shade / 5) * 5;
    paths.push(`<path fill="rgb(${tone},${tone},${tone})" d="${path}"/>`);
  };
  for (let row = 0; row < 11; row++) {
    for (let col = 0; col < 31; col++) {
      const x = 10 + col * 19 + (row % 2) * 9;
      const floor = 67 + row * 7;
      const peak = (a, b) =>
        Math.exp(-(((col - a) / 3) ** 2 + ((row - b) / 2.8) ** 2));
      const wave = peak(9, 5) * 48 + peak(17, 4) * 84 + peak(23, 6) * 55;
      const strength =
        (Math.sin(col * 11 + row * 7) * Math.cos(col * 2 - row * 3) + 1) / 2;
      const h = Math.round(2 + wave * (0.17 + strength * 0.83));
      const light = Math.min(255, 32 + Math.round(strength * 30 + h * 3.1));
      const y = floor - h;
      face(15 + h * 0.6, `M${x} ${y + 6}l8 -5v${h}l-8 5Z`);
      face(25 + h * 1.65, `M${x} ${y + 6}l-8 -5v${h}l8 5Z`);
      face(light, `M${x} ${y + 5}l-8 -5 8 -5 8 5Z`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 145">${paths.join("")}</svg>`;
};

const output = new URL("../public/", import.meta.url);
await mkdir(output, { recursive: true });
for (const name of ["index.html", "style.css", "app.js", "model.js"]) {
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
await writeFile(new URL("relieve.svg", output), landscape());
