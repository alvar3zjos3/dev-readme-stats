// @ts-check

import { describe, expect, it, jest } from "@jest/globals";
import "@testing-library/jest-dom";
import { RETRIES, retryer } from "../src/common/retryer.js";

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
