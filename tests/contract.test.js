/** @jest-environment node */
import { expect, it } from "@jest/globals";
import { validOptions } from "../src/common/options.js";
import { validateSvg } from "../src/common/svg.js";
import { loadCardData } from "../src/common/card-data.js";

it.each([
  ["stats", { commits_year: 2000, include_all_commits: true }],
  ["stats", { line_height: "12px" }],
  ["stats", { show_icons: "1" }],
  ["pin", { repo: {} }],
  ["gist", { id: [] }],
  ["top-langs", { count_weight: "NaN" }],
  ["top-langs", { layout: "bad" }],
  ["stats", { custom_title: "a".repeat(4097) }],
  ["wakatime", { api_domain: "example.com" }],
  ["wakatime", { display_format: "invalid" }],
  ["wakatime", { show_owner: true }],
])("rechaza opciones ambiguas de %s (%#)", (card, query) => {
  expect(validOptions(card, query)).toBe(false);
});
it.each([
  "<text>",
  "<style>@im<!-- -->port 'x'</style>",
  '<g filter="url(https://example.org)"/>',
  '<path href="x"/>',
  '<text onload="x"/>',
  "<script/>",
  "<SCRIPT/>",
  "<ScRiPt/>",
])("descarta XML no válido o contenido activo (%#)", (body) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg"><g data-testid="main-card-body">${body}</g></svg>`;
  expect(() => validateSvg(svg)).toThrow();
});
it("aísla datos entre lotes y entre 1000 renderizados consecutivos", async () => {
  let requests = 0;
  const read = async () => ({ metrics: [++requests] });
  const req = { cardCache: new Map() };
  for (let i = 0; i < 1000; i++) {
    const data = await loadCardData(req, read, "dev");
    data.metrics.push(i);
    expect(data.metrics.length).toBe(2);
  }
  expect(requests).toBe(1);
  expect(await loadCardData({ cardCache: new Map() }, read, "dev")).toEqual({
    metrics: [2],
  });
});

it("deduplica promesas sin envenenar la caché tras un error", async () => {
  const req = { cardCache: new Map() };
  let count = 0;
  const read = async () => {
    if (++count === 1) {
      throw new Error("offline");
    }
    return { count };
  };
  await expect(loadCardData(req, read, "dev")).rejects.toThrow("offline");
  const all = await Promise.all(
    Array.from({ length: 100 }, () => loadCardData(req, read, "dev")),
  );
  expect(count).toBe(2);
  expect(all[0]).not.toBe(all[1]);
  expect(all[99]).toEqual({ count: 2 });
});

it("comparte solo lecturas HTTP simultáneas y separa filtros y errores", async () => {
  let calls = 0;
  const read = async (name) => ({ name, count: ++calls });
  const load = (name) => loadCardData({ method: "GET" }, read, name);
  const [a, b, c] = await Promise.all([load("uno"), load("uno"), load("dos")]);
  expect(a).toEqual(b);
  expect(a).not.toBe(b);
  expect(c.count).toBe(2);
  expect((await load("uno")).count).toBe(3);
  const failure = async () => {
    calls++;
    throw new Error("sin red");
  };
  const retry = () => loadCardData({ method: "GET" }, failure, "uno");
  await Promise.allSettled([retry(), retry()]);
  await expect(retry()).rejects.toThrow("sin red");
  expect(calls).toBe(5);
});
