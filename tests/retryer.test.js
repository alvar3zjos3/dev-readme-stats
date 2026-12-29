// @ts-check

import {
  beforeEach,
  afterEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";
import "@testing-library/jest-dom";
let retryer;
let RETRIES;
beforeEach(async () => {
  jest.resetModules();
  ({ retryer, RETRIES } = await import("../src/common/retryer.js"));
});
afterEach(() => {
  jest.useRealTimers();
});

const fetcher = jest.fn(() => {
  return new Promise((res) => res({ data: "ok" }));
});

const fetcherFail = jest.fn(() => {
  return new Promise((res) =>
    res({ data: { errors: [{ type: "RATE_LIMITED" }] } }),
  );
});

const fetcherFailOnSecondTry = jest.fn((_vars, _token, retries) => {
  return new Promise((res) => {
    // faking rate limit
    // @ts-ignore
    if (retries < 1) {
      return res({ data: { errors: [{ type: "RATE_LIMITED" }] } });
    }
    return res({ data: "ok" });
  });
});

const fetcherFailWithMessageBasedRateLimitErr = jest.fn(
  (_vars, _token, retries) => {
    return new Promise((res) => {
      // faking rate limit
      // @ts-ignore
      if (retries < 1) {
        return res({
          data: {
            errors: [
              {
                type: "ASDF",
                message: "API rate limit already exceeded for user ID 11111111",
              },
            ],
          },
        });
      }
      return res({ data: "ok" });
    });
  },
);

describe("Prueba de Retryer", () => {
  it("el reintentador debe devolver value and have zero retries on first try", async () => {
    let res = await retryer(fetcher, {});

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(res).toStrictEqual({ data: "ok" });
  });

  it("el reintentador debe devolver value and have 2 retries", async () => {
    let res = await retryer(fetcherFailOnSecondTry, {});

    expect(fetcherFailOnSecondTry).toHaveBeenCalledTimes(2);
    expect(res).toStrictEqual({ data: "ok" });
  });

  it("el reintentador debe devolver value and have 2 retries with message based rate limit error", async () => {
    let res = await retryer(fetcherFailWithMessageBasedRateLimitErr, {});

    expect(fetcherFailWithMessageBasedRateLimitErr).toHaveBeenCalledTimes(2);
    expect(res).toStrictEqual({ data: "ok" });
  });

  it("el reintentador debe lanzar un error específico error if maximum retries reached", async () => {
    try {
      await retryer(fetcherFail, {});
    } catch (err) {
      expect(fetcherFail).toHaveBeenCalledTimes(RETRIES);
      // @ts-ignore
      expect(err.message).toBe(
        "Tiempo de inactividad por límite de tasa de la API de GitHub",
      );
    }
  });
});

it("rota solo al agotarse la cuota primaria y deduplica las credenciales", async () => {
  const read = jest
    .fn()
    .mockRejectedValueOnce({
      response: { status: 403, headers: { "x-ratelimit-remaining": "0" } },
    })
    .mockResolvedValueOnce({ data: "ok" });
  expect(RETRIES).toBe(2);
  await expect(retryer(read, {})).resolves.toEqual({ data: "ok" });
  expect(read.mock.calls.map((call) => call[1])).toEqual([
    "fixture-a",
    "fixture-b",
  ]);
});
it.each([{}, { "x-ratelimit-remaining": "0", "retry-after": "60" }])(
  "no cambia de identidad ante restricciones de acceso %j",
  async (headers) => {
    const read = jest
      .fn()
      .mockRejectedValue({ response: { status: 403, headers } });
    await expect(retryer(read, {})).rejects.toThrow("403");
    expect(read).toHaveBeenCalledTimes(1);
  },
);

it("respeta Retry-After de GraphQL sin cambiar de credencial", async () => {
  const read = jest.fn().mockResolvedValue({
    headers: { "retry-after": "120" },
    data: { errors: [{ type: "RATE_LIMITED" }] },
  });
  await expect(retryer(read, {})).rejects.toMatchObject({ type: "MAX_RETRY" });
  expect(read).toHaveBeenCalledTimes(1);
});

it("recuerda el reinicio por credencial y separa las cuotas de búsqueda y GraphQL", async () => {
  jest.useFakeTimers({ now: 100000 });
  const read = jest
    .fn()
    .mockResolvedValueOnce({
      headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": "110" },
      data: { ok: true },
    })
    .mockResolvedValue({ data: { ok: true } });
  await retryer(read, {});
  await retryer(read, {});
  await retryer(read, {}, "search");
  jest.advanceTimersByTime(10001);
  await retryer(read, {});
  expect(read.mock.calls.map((call) => call[2])).toEqual([0, 1, 0, 0]);
});

it("pausa todas las credenciales hasta que expire Retry-After", async () => {
  jest.useFakeTimers();
  const read = jest
    .fn()
    .mockRejectedValueOnce({
      response: { status: 429, headers: { "retry-after": "45" } },
    })
    .mockResolvedValue({ data: { ok: true } });
  await expect(retryer(read, {})).rejects.toThrow();
  jest.advanceTimersByTime(44999);
  await expect(retryer(read, {})).rejects.toMatchObject({ type: "MAX_RETRY" });
  expect(read).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(1);
  await expect(retryer(read, {})).resolves.toMatchObject({
    data: { ok: true },
  });
});
it("un límite secundario sin fecha detiene la rotación al menos un minuto", async () => {
  jest.useFakeTimers();
  const read = jest
    .fn()
    .mockResolvedValueOnce({
      data: { errors: [{ message: "secondary rate limit" }] },
    })
    .mockResolvedValue({ data: {} });
  await expect(retryer(read, {})).rejects.toThrow();
  jest.advanceTimersByTime(59999);
  await expect(retryer(read, {})).rejects.toThrow();
  expect(read).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(1);
  await retryer(read, {});
});

it.each(["desconocido", "__proto__", "constructor"])(
  "rechaza grupos de cuota ajenos al catálogo (%s) antes de consultar",
  async (resource) => {
    const read = jest.fn();
    await expect(retryer(read, {}, resource)).rejects.toThrow(
      "Grupo de cuota no válido",
    );
    expect(read).not.toHaveBeenCalled();
  },
);

it.each([403, 429])(
  "respeta el límite secundario HTTP %i en ambos grupos",
  async (status) => {
    jest.useFakeTimers();
    const read = jest
      .fn()
      .mockRejectedValueOnce({
        response: {
          status,
          headers: { "retry-after": "90" },
          data: { message: "secondary rate limit" },
        },
      })
      .mockResolvedValue({ data: { ok: true } });
    await expect(retryer(read, {})).rejects.toMatchObject({
      type: "MAX_RETRY",
    });
    jest.advanceTimersByTime(89999);
    await expect(retryer(read, {}, "search")).rejects.toMatchObject({
      type: "MAX_RETRY",
    });
    expect(read).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(1);
    await expect(retryer(read, {}, "search")).resolves.toMatchObject({
      data: { ok: true },
    });
    expect(read.mock.calls.map((call) => call[2])).toEqual([0, 0]);
  },
);
