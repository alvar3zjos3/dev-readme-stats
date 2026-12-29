import { afterEach, expect, it, jest } from "@jest/globals";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import { fetchTopLanguages } from "../src/fetchers/top-languages.js";
import { readJson, withRequestBudget } from "../src/common/http.js";
import topLangs from "../api/top-langs.js";

const mock = new MockAdapter(axios, { onNoMatch: "throwException" });
afterEach(() => {
  mock.reset();
  jest.useRealTimers();
});
const connection = (items, cursor = null, totalCount = items.length) => ({
  items,
  totalCount,
  pageInfo: { hasNextPage: cursor !== null, endCursor: cursor },
});
const lang = (name) => ({ size: 10, node: { name, color: null } });
const repo = (name, attrs = {}) => ({
  id: name,
  name,
  isArchived: false,
  isFork: false,
  stargazerCount: 5,
  languages: connection([lang("JS")]),
  ...attrs,
});
const page = (...args) => ({
  data: { user: { repositories: connection(...args) } },
});

it("incluye el repositorio 101 y el lenguaje 26 con cursores independientes", async () => {
  const first = Array.from({ length: 100 }, (_, i) => repo("r" + i));
  first[0].languages = connection(
    Array.from({ length: 25 }, (_, i) => lang("L" + i)),
    "leng",
    26,
  );
  mock
    .onPost()
    .replyOnce(200, page(first, "repo", 101))
    .onPost()
    .replyOnce(200, {
      data: {
        node: {
          isPrivate: false,
          languages: connection([lang("extra")], null, 26),
        },
      },
    })
    .onPost()
    .replyOnce(200, page([repo("ultimo")], null, 101));
  const result = await fetchTopLanguages("dev");
  expect(result.JS).toMatchObject({ size: 1000, count: 100 });
  expect(result.extra).toMatchObject({ size: 10, count: 1 });
  expect(mock.history.post.map((r) => JSON.parse(r.data).variables)).toEqual([
    { login: "dev", after: null },
    { id: "r0", after: "leng" },
    { login: "dev", after: "repo" },
  ]);
});

it("filtra antes de leer páginas adicionales y da prioridad a las exclusiones", async () => {
  mock
    .onPost()
    .reply(
      200,
      page([
        repo("Uno"),
        repo("dos", { languages: connection([lang("JS")], "cursor", 2) }),
        repo("tres", { isArchived: true }),
        repo("cuatro", { stargazerCount: 0 }),
        repo("otro"),
      ]),
    );
  const result = await fetchTopLanguages("dev", ["DOS"], 1, 0, {
    include_repo: ["uno", "dos", "tres", "cuatro"],
    min_stars: 1,
    exclude_archived: true,
  });
  expect(result.JS.count).toBe(1);
  expect(mock.history.post).toHaveLength(1);
});
it.each([
  page([repo("a"), repo("A")]),
  page([repo("a")], null, 2),
  page([], "cursor", 4),
  page([repo("a", { languages: connection([lang("JS"), lang("JS")]) })]),
  page([repo("a", { languages: connection([lang("JS")], null, 2) })]),
])("rechaza datos duplicados o incompletos (%#)", async (data) => {
  mock.onPost().reply(200, data);
  await expect(fetchTopLanguages("dev")).rejects.toThrow();
});
it("descarta la primera página y no almacena un error de la segunda", async () => {
  mock
    .onPost()
    .replyOnce(200, page([repo("a")], "r", 2))
    .onPost()
    .replyOnce(200, { errors: [{ message: "privado" }] });
  const headers = {};
  const svg = await topLangs(
    { query: { username: "dev" } },
    {
      setHeader: (k, v) => {
        headers[k] = v;
      },
      send: (value) => value,
    },
  );
  expect(svg).toContain('data-card-error="true"');
  expect(svg).not.toContain("privado");
  expect(headers["Cache-Control"]).toBe("no-store");
});
it("no inicia otra página al consumir el tiempo de la tarjeta", async () => {
  jest.useFakeTimers();
  await withRequestBudget(async () => {
    jest.advanceTimersByTime(8501);
    await expect(
      readJson({ url: "https://api.github.com/graphql" }),
    ).rejects.toThrow("presupuesto");
  });
  expect(mock.history.get).toHaveLength(0);
});

it("rechaza un total que cambia entre páginas", async () => {
  mock
    .onPost()
    .replyOnce(200, page([repo("a")], "siguiente", 2))
    .onPost()
    .replyOnce(200, page([repo("b"), repo("c")], null, 3));
  await expect(fetchTopLanguages("dev")).rejects.toThrow(
    "Paginación no válida",
  );
  expect(mock.history.post).toHaveLength(2);
});

it.each([
  null,
  { isPrivate: true, languages: connection([lang("CSS")], null, 2) },
])(
  "descarta los datos si el repositorio desaparece o pasa a privado (%#)",
  async (node) => {
    mock
      .onPost()
      .replyOnce(
        200,
        page([
          repo("a", { languages: connection([lang("JS")], "siguiente", 2) }),
        ]),
      )
      .onPost()
      .replyOnce(200, { data: { node } });
    await expect(fetchTopLanguages("dev")).rejects.toThrow(
      "Repositorio no disponible",
    );
    expect(mock.history.post).toHaveLength(2);
  },
);
