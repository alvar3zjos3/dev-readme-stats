import { afterEach, expect, jest, test } from "@jest/globals";
import {
  contrast,
  generate,
  readStyles,
  saveStyle,
  storeStyles,
} from "../web/studio.js";
import { palette } from "../web/model.js";
const keys = Object.keys(palette);
afterEach(() => {
  jest.restoreAllMocks();
  localStorage.clear();
});
test("el generador ajusta texto y acento de claros y oscuros a un mínimo de 4,5", () => {
  expect(contrast("000000", "ffffff")).toBe(21);
  for (const accent of [
    "ffffff",
    "000000",
    "888888",
    "f82199",
    "bedcee",
    "ffff00",
    "0000ff",
  ]) {
    for (const light of [true, false]) {
      const colors = generate(accent, light);
      for (const name of [
        "title_color",
        "text_color",
        "icon_color",
        "ring_color",
      ]) {
        expect(contrast(colors.bg_color, colors[name])).toBeGreaterThanOrEqual(
          4.5,
        );
      }
    }
  }
});
test("solo almacena el estilo local, incluso si hay usuarios o tokens en memoria", () => {
  const saved = saveStyle(
    [],
    "Tinta",
    {
      theme: "default",
      username: "abc",
      font: "mono",
      title_color: "334455",
      token: "test",
    },
    keys,
  );
  expect(saved).toEqual([
    { name: "Tinta", theme: "default", font: "mono", title_color: "334455" },
  ]);
  expect(saveStyle(saved, "TINTA", {}, keys)).toContain("Ya tienes");
  expect(saveStyle(saved, "", {}, keys)).toContain("nombre");
  expect(saveStyle(Array(12).fill(saved[0]), "Extra", {}, keys)).toContain(
    "Elimina",
  );
  expect(
    storeStyles([
      ...saved,
      { ...saved[0], bg_color: "url(x)" },
      { ...saved[0], unexpected: 1 },
      null,
    ]),
  ).toBe(true);
  expect(readStyles({ default: {} }, keys)).toEqual(saved);
  localStorage.setItem(localStorage.key(0), "{}");
  expect(readStyles({}, keys)).toEqual([]);
  localStorage.setItem(localStorage.key(0), "{");
  expect(readStyles({}, keys)).toEqual([]);
  jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw Error();
  });
  expect(storeStyles(saved)).toBe(false);
});
