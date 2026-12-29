/** @jest-environment node */
import { expect, it, jest } from "@jest/globals";
import { CustomError, publicError } from "../src/common/error.js";

const marker = "detalle-privado-de-transporte";
const loadCardData = jest.fn().mockRejectedValue(
  Object.assign(new Error(marker), {
    secondaryMessage: marker,
    response: { data: marker },
  }),
);
jest.unstable_mockModule("../src/common/card-data.js", () => ({
  loadCardData,
}));
const { api, gist, pin, topLangs, wakatime } = await import("../src/index.js");

it.each([
  ["stats", api, { username: "dev" }],
  ["pin", pin, { username: "dev", repo: "stats" }],
  ["top-langs", topLangs, { username: "dev" }],
  ["gist", gist, { id: "abcdef" }],
  ["wakatime", wakatime, { username: "dev" }],
])(
  "%s no publica datos internos ni almacena el error",
  async (_, handler, query) => {
    const headers = new Map();
    loadCardData.mockClear();
    const result = await handler(
      { query },
      {
        setHeader: (name, value) => headers.set(name, value),
        send: (svg) => svg,
      },
    );
    expect(loadCardData).toHaveBeenCalledTimes(1);
    expect(result).toContain('data-card-error="true"');
    expect(result).not.toContain(marker);
    expect(headers.get("Cache-Control")).toBe("no-store");
    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headers.get("Content-Security-Policy")).toContain(
      "default-src 'none'",
    );
  },
);

it.each([
  CustomError.NO_TOKENS,
  CustomError.USER_NOT_FOUND,
  CustomError.GITHUB_REST_API_ERROR,
  marker,
])("usa textos propios para la categoría %s", (type) => {
  const error = new CustomError(marker, type);
  error.secondaryMessage = marker;
  expect(JSON.stringify(publicError(error))).not.toMatch(
    /detalle-privado|PAT_1/,
  );
});
