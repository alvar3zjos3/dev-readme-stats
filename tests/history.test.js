/** @jest-environment node */
import {
  jest,
  afterEach,
  beforeEach,
  describe,
  expect,
  test,
} from "@jest/globals";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import { history, validOptions, validateSvg } from "../src/index.js";
import { periods } from "../src/history/period.js";
import { counts, segments } from "../src/history/data.js";
import { renderHistory } from "../src/history/card.js";

const now = Date.parse("2024-03-01T00:01:00Z");
test("UTC conserva el día bisiesto y dos intervalos inclusivos", () => {
  expect(periods({ days: 2 }, now)).toEqual({
    days: 2,
    current: { start: "2024-02-28", end: "2024-02-29" },
    reference: { start: "2024-02-26", end: "2024-02-27" },
  });
  const pair = periods({ compare_user: "other", days: 365 }, now);
  expect(pair.current).toEqual(pair.reference);
  expect(periods({ days: 2, end_date: "2024-03-01" }, now)).toBeNull();
});
test.each([
  { days: 0 },
  { days: 366 },
  { days: 1.5 },
  { end_date: "2023-02-29" },
  { end_date: "2025-13-02" },
  { end_date: "2008-01-03" },
  { end_date: "12/12/2024" },
  { compare_user: "alice" },
  { compare_user: "<test>" },
  { username: "-dev" },
  { layout: "panel" },
  { locale: "fr" },
])("rechaza opciones incompatibles %o", (input) => {
  expect(validOptions("history", { username: "Alice", ...input })).toBe(false);
});
const day = "2024-02-29";
const row = (commits) => {
  const totals = { commits, prs: 2, reviews: 4, issues: 1 };
  return { totals, p0: totals, p1: totals };
};
test("rechaza informes parciales, negativos o fuera del rango de GraphQL", () => {
  for (const value of [null, undefined, -1, 1.5, 2147483648, "2"]) {
    expect(() => counts({ ...row(1).totals, reviews: value })).toThrow();
  }
  expect(() => counts(null)).toThrow();
});
test.each([1, 7, 8, 30, 365])(
  "los tramos cubren exactamente %i días en UTC",
  (days) => {
    const parts = segments(day, days);
    expect(parts).toHaveLength(Math.min(8, days));
    let cursor = Date.parse(day);
    for (const { from, to, length } of parts) {
      expect(Date.parse(from)).toBe(cursor);
      expect(length).toBeGreaterThan(0);
      cursor += length * 86400000;
      expect(Date.parse(to)).toBe(cursor - 1000);
    }
    expect(cursor).toBe(Date.parse(day) + days * 86400000);
  },
);
test.each(["tendencia", "barras"])(
  "representa ceros y descensos por métrica en %s",
  (layout) => {
    const empty = { commits: 0, prs: 0, reviews: 0, issues: 0 };
    const data = {
      ...periods({ days: 1, end_date: day }),
      login: "dev",
      peer: "dev",
      primary: empty,
      baseline: { ...empty, prs: 2 },
      trend: [empty],
    };
    const svg = renderHistory(data, {
      layout,
      locale: "en",
      disable_animations: true,
    });
    validateSvg(svg);
    expect(svg).toContain("Previous period");
    expect(svg).toContain("PR reviews");
    expect(svg).toContain(">-2</text>");
    expect(svg).not.toMatch(/NaN|Infinity|@keyframes/);
  },
);
test("el informe conserva diferencias grandes y cada serie tiene escala propia", () => {
  const data = {
    ...periods({ days: 2, end_date: day, compare_user: "peer" }),
    login: "dev",
    peer: "peer",
    primary: row(2147483647).totals,
    baseline: row(1).totals,
    trend: [row(1).totals, row(2).totals],
  };
  const svg = renderHistory(data, { locale: "en" });
  expect(svg).toContain("@peer");
  expect(svg).toContain("A · daily mean");
  expect(svg).toContain("+2147483646");
  expect(svg).toContain("M0.00 13.00L136.00 2.00");
  validateSvg(svg);
});
const base = { username: "dev", days: 2, end_date: day };
const invoke = async (query, headers = {}) => {
  const res = {
    headers: {},
    setHeader(name, value) {
      this.headers[name] = value;
    },
    end(body) {
      this.body = body;
    },
  };
  await history({ method: "GET", query, headers }, res);
  return res;
};
describe("Informe de desarrollo por GraphQL", () => {
  let mock;
  beforeEach(() => {
    mock = new MockAdapter(axios, { onNoMatch: "throwException" });
  });
  afterEach(() => {
    mock.restore();
    jest.restoreAllMocks();
  });
  test("si el reloj retrocede al día anterior, no se consulta un día aún incompleto", async () => {
    jest
      .spyOn(Date, "now")
      .mockReturnValueOnce(now)
      .mockReturnValue(now - 120000);
    const { body, headers } = await invoke({ ...base, end_date: day });
    expect(body).toContain("data-card-error");
    expect(headers["Cache-Control"]).toBe("no-store");
    expect(mock.history.post).toHaveLength(0);
  });
  test("dos periodos en una consulta y cuatro métricas independientes, con ETag", async () => {
    mock.onPost().reply(200, {
      data: {
        current: row(3),
        reference: row(2),
      },
    });
    const { body, headers } = await invoke(base);
    expect(mock.history.post).toHaveLength(1);
    const payload = JSON.parse(mock.history.post[0].data);
    expect(payload.query).not.toContain("contributionCalendar");
    expect(payload.query).toContain("totalPullRequestReviewContributions");
    expect(body).toContain('data-testid="current-reviews">4<');
    expect(payload.variables).toEqual({
      login: "dev",
      peer: "dev",
      from: "2024-02-28T00:00:00Z",
      to: "2024-02-29T23:59:59Z",
      baseFrom: "2024-02-26T00:00:00Z",
      baseTo: "2024-02-27T23:59:59Z",
    });
    expect(body).toContain(">+1</text>");
    expect(body).toContain("Periodo anterior");
    validateSvg(body);
    const next = await invoke(base, { "if-none-match": headers.ETag });
    expect(next.statusCode).toBe(304);
    expect(next.body).toBeUndefined();
  });
  test("las cuentas comparadas se consultan en las mismas fechas y sin porcentajes ficticios", async () => {
    mock.onPost().reply(200, {
      data: {
        current: row(2),
        reference: row(0),
      },
    });
    const { body } = await invoke({
      ...base,
      compare_user: "peer",
      layout: "barras",
    });
    expect(JSON.parse(mock.history.post[0].data).variables).toMatchObject({
      peer: "peer",
      baseFrom: "2024-02-28T00:00:00Z",
    });
    expect(body).toContain("@peer");
    expect(body).toContain(">+2</text>");
    validateSvg(body);
  });
  test("no revela fallos ni guarda datos parciales en caché", async () => {
    mock
      .onPost()
      .replyOnce(200, { data: { current: row(1) } })
      .onPost()
      .replyOnce(200, { errors: [{ message: "privado" }] });
    for (const query of [
      base,
      base,
      { days: 2 },
      { ...base, days: 367 },
      { ...base, compare_user: "Renovate-Bot" },
    ]) {
      const { body, headers } = await invoke(query);
      expect(body).toContain("data-card-error");
      expect(body).not.toContain("privado");
      expect(headers["Cache-Control"]).toBe("no-store");
    }
    expect(mock.history.post).toHaveLength(2);
  });
});
