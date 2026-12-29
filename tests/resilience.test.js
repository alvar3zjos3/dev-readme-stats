import { afterEach, describe, expect, it } from "@jest/globals";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import { readJson } from "../src/common/http.js";
import { fetchWakatimeStats } from "../src/fetchers/wakatime.js";
import { fetchTopLanguages } from "../src/fetchers/top-languages.js";
import { renderWakatimeCard } from "../src/cards/wakatime.js";
import { renderTopLanguages } from "../src/cards/top-languages.js";
import { Card } from "../src/common/Card.js";
import { isValidGradient } from "../src/common/color.js";

const mock = new MockAdapter(axios);
const read = () =>
  readJson({ url: "https://api.github.com/graphql", method: "post" });
afterEach(() => mock.reset());

describe("Límites de red", () => {
  it.each([400, 401, 403, 404])("no reintenta HTTP %i", async (status) => {
    mock.onPost().reply(status);
    await expect(read()).rejects.toMatchObject({ response: { status } });
    expect(mock.history.post).toHaveLength(1);
  });

  it.each([429, 500, 502, 503, 504])(
    "se recupera de un HTTP %i transitorio",
    async (status) => {
      mock
        .onPost()
        .replyOnce(status, {}, { "retry-after": "0" })
        .onPost()
        .reply(200, { ok: true });
      await expect(read()).resolves.toMatchObject({ data: { ok: true } });
      expect(mock.history.post).toHaveLength(2);
      expect(mock.history.post[0]).toMatchObject({
        timeout: 5000,
        maxRedirects: 0,
        responseType: "json",
      });
    },
  );

  it("acota los intentos ante fallos persistentes", async () => {
    mock.onPost().reply(503, {}, { "retry-after": "0" });
    await expect(read()).rejects.toThrow();
    expect(mock.history.post).toHaveLength(2);
  });

  it("no ignora Retry-After largo ni reintenta antes de tiempo", async () => {
    mock.onPost().reply(429, {}, { "retry-after": "60" });
    await expect(read()).rejects.toThrow();
    expect(mock.history.post).toHaveLength(1);
  });

  it.each([null, "", "{", [], "not json"])(
    "rechaza respuestas vacías o corruptas (%j)",
    async (body) => {
      mock.onPost().reply(200, body);
      await expect(read()).rejects.toThrow();
    },
  );

  it("aborta al agotar el tiempo de espera", async () => {
    mock.onPost().timeout();
    await expect(read()).rejects.toThrow(/timeout/i);
    expect(mock.history.post).toHaveLength(1);
  });

  it("no acepta una respuesta incompleta de WakaTime como actividad cero", async () => {
    mock.onGet().reply(200, { data: {} });
    await expect(
      fetchWakatimeStats({ username: "dev", api_domain: "wakatime.com" }),
    ).rejects.toThrow();
    await expect(
      fetchWakatimeStats({ username: "dev", api_domain: "invalid.example" }),
    ).rejects.toThrow("Dominio");
    expect(mock.history.get).toHaveLength(1);
    expect(mock.history.get[0].url).toMatch(/^https:\/\/wakatime\.com\//);
  });
});

describe("Métricas y salida SVG", () => {
  it("cuenta cada lenguaje por separado aunque se intercalen", async () => {
    const nodes = ["A", "B", "A", "B", "A"].map((name, index) => ({
      name: "r" + index,
      isArchived: false,
      isFork: false,
      stargazerCount: 1,
      languages: {
        pageInfo: { hasNextPage: false, endCursor: null },
        totalCount: 1,
        items: [{ size: 10, node: { name, color: null } }],
      },
    }));
    mock.onPost().reply(200, {
      data: {
        user: {
          repositories: {
            pageInfo: { hasNextPage: false, endCursor: null },
            totalCount: nodes.length,
            items: nodes,
          },
        },
      },
    });
    const result = await fetchTopLanguages("dev", [], 1, 1);
    expect(result.A).toMatchObject({ size: 90, count: 3 });
    expect(result.B).toMatchObject({ size: 40, count: 2 });
  });

  it("no inserta atributos desde el radio, el degradado o el título", () => {
    const value = '4" broken="x';
    expect(isValidGradient([value, "fff", "aaa"])).toBe(false);
    const card = new Card({
      border_radius: value,
      customTitle: "<b> & &#60; 😀",
    });
    const doc = new DOMParser().parseFromString(
      card.render(""),
      "image/svg+xml",
    );
    expect(doc.querySelector("parsererror, b, [broken]")).toBeNull();
    expect(doc.querySelector("text").textContent).toBe("<b> & &#60; 😀");
  });

  it.each(["normal", "compact"])(
    "escapa etiquetas y texto de WakaTime (%s)",
    (layout) => {
      const lang = {
        name: 'A" broken="x<&🚀',
        text: "<b> &",
        hours: 1,
        minutes: 1,
        percent: 0,
      };
      const svg = renderWakatimeCard({ languages: [lang] }, { layout });
      const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
      expect(doc.querySelector("parsererror, b, [broken]")).toBeNull();
      expect(doc.documentElement.textContent).toContain(lang.name);
      expect(svg).not.toContain("NaN");
    },
  );

  it.each(["normal", "compact", "pie", "donut", "donut-vertical"])(
    "valida nombre y color de lenguajes (%s)",
    (layout) => {
      const svg = renderTopLanguages(
        { A: { name: "<b>&", size: 5, color: 'red" broken="x' } },
        { layout },
      );
      const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
      expect(doc.querySelector("parsererror, b, [broken]")).toBeNull();
      expect(doc.documentElement.textContent).toContain("<b>&");
    },
  );

  it("tolera un usuario sin bytes de lenguajes", () => {
    expect(
      renderTopLanguages({ A: { name: "A", size: 0, color: null } }),
    ).not.toMatch(/NaN|Infinity/);
  });
});

it.each([
  [{}, { "x-ratelimit-remaining": "0" }],
  [{ message: "You have exceeded a secondary rate limit" }, {}],
])(
  "deriva el 429 de cuota al gestor sin repetir la lectura (%#)",
  async (data, headers) => {
    mock.onPost().reply(429, data, headers);
    await expect(read()).rejects.toMatchObject({ response: { status: 429 } });
    expect(mock.history.post).toHaveLength(1);
  },
);
