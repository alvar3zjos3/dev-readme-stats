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
import { series } from "../src/history/data.js";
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
const calendar = (start, counts) => {
  const contributionDays = counts.map((contributionCount, i) => ({
    date: new Date(Date.parse(start) + 86400000 * i).toISOString().slice(0, 10),
    contributionCount,
  }));
  return {
    contributionsCollection: {
      contributionCalendar: {
        totalContributions: counts.reduce((a, b) => a + b, 0),
        weeks: [{ contributionDays }],
      },
    },
  };
};
const day = "2024-02-29";
const range = { start: day, end: day };
test("rechaza días negativos, desordenados, ausentes y totales incoherentes", () => {
  const incomplete = calendar(day, [1]);
  incomplete.contributionsCollection.contributionCalendar.totalContributions = 0;
  const partial = calendar(day, [1]);
  partial.contributionsCollection.contributionCalendar.weeks = [null];
  for (const item of [
    null,
    calendar(day, [-1]),
    calendar(day, [1.5]),
    calendar("2024-02-28", [1]),
    calendar(day, []),
    partial,
    incomplete,
  ]) {
    expect(() => series(item, range, 1)).toThrow();
  }
});
test("el último grupo corto usa la media de sus días y la primera fecha del máximo", () => {
  const counts = Array(31).fill(2);
  const current = series(
    calendar("2024-01-01", counts),
    { start: "2024-01-01", end: "2024-01-31" },
    31,
  );
  expect(current).toMatchObject({
    total: 62,
    peakDate: "2024-01-01",
    peak: 2,
    active: 31,
  });
  const data = {
    days: 31,
    current,
    reference: current,
    login: "alice",
    peer: "other",
  };
  const svg = renderHistory(data, {
    layout: "barras",
    locale: "en",
    disable_animations: true,
  });
  expect(svg.match(/height="74"/g)).toHaveLength(32);
  expect(svg).toContain("Daily mean / 2d");
  expect(svg).not.toContain("@keyframes");
  validateSvg(svg);
});
test("no divide por cero con dos calendarios vacíos", () => {
  const empty = series(calendar(day, [0]), range, 1);
  const svg = renderHistory({
    days: 1,
    current: empty,
    reference: empty,
    login: "dev",
    peer: "peer",
  });
  validateSvg(svg);
  expect(svg).not.toMatch(/NaN|Infinity|0%<\/text>/);
  expect(svg).toContain("0 / 1");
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
describe("Historial por GraphQL", () => {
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
  test("dos periodos en una consulta y una escala compartida, con ETag", async () => {
    mock.onPost().reply(200, {
      data: {
        current: calendar("2024-02-28", [3, 0]),
        reference: calendar("2024-02-26", [1, 1]),
      },
    });
    const { body, headers } = await invoke(base);
    expect(mock.history.post).toHaveLength(1);
    const payload = JSON.parse(mock.history.post[0].data);
    expect(payload.variables).toEqual({
      login: "dev",
      peer: "dev",
      from: "2024-02-28T00:00:00Z",
      to: "2024-02-29T23:59:59Z",
      baseFrom: "2024-02-26T00:00:00Z",
      baseTo: "2024-02-27T23:59:59Z",
    });
    expect(body).toContain("+50%");
    expect(body).toContain("Periodo anterior");
    validateSvg(body);
    const next = await invoke(base, { "if-none-match": headers.ETag });
    expect(next.statusCode).toBe(304);
    expect(next.body).toBeUndefined();
  });
  test("las cuentas comparadas se consultan en las mismas fechas y sin porcentajes ficticios", async () => {
    mock.onPost().reply(200, {
      data: {
        current: calendar("2024-02-28", [1, 1]),
        reference: calendar("2024-02-28", [0, 0]),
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
      .replyOnce(200, { data: { current: calendar("2024-02-28", [1, 0]) } })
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
