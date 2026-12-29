// @ts-check

import { afterEach, describe, expect, it, jest } from "@jest/globals";
import "@testing-library/jest-dom";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import topLangs from "../api/top-langs.js";
import { renderTopLanguages } from "../src/cards/top-languages.js";
import { renderError } from "../src/common/render.js";
import { CACHE_TTL, DURATIONS } from "../src/common/cache.js";

const data_langs = {
  data: {
    user: {
      repositories: {
        pageInfo: { hasNextPage: false, endCursor: null },
        totalCount: 4,
        items: [
          {
            isArchived: false,
            isFork: false,
            stargazerCount: 1,
            name: "test-repo-1",
            languages: {
              pageInfo: { hasNextPage: false, endCursor: null },
              totalCount: 1,
              items: [{ size: 150, node: { color: "#0f0", name: "HTML" } }],
            },
          },
          {
            isArchived: false,
            isFork: false,
            stargazerCount: 1,
            name: "test-repo-2",
            languages: {
              pageInfo: { hasNextPage: false, endCursor: null },
              totalCount: 1,
              items: [{ size: 100, node: { color: "#0f0", name: "HTML" } }],
            },
          },
          {
            isArchived: false,
            isFork: false,
            stargazerCount: 1,
            name: "test-repo-3",
            languages: {
              pageInfo: { hasNextPage: false, endCursor: null },
              totalCount: 1,
              items: [
                { size: 100, node: { color: "#0ff", name: "javascript" } },
              ],
            },
          },
          {
            isArchived: false,
            isFork: false,
            stargazerCount: 1,
            name: "test-repo-4",
            languages: {
              pageInfo: { hasNextPage: false, endCursor: null },
              totalCount: 1,
              items: [
                { size: 100, node: { color: "#0ff", name: "javascript" } },
              ],
            },
          },
        ],
      },
    },
  },
};

const error = {
  errors: [
    {
      type: "NOT_FOUND",
      path: ["user"],
      locations: [],
      message: "Could not fetch user",
    },
  ],
};

const langs = {
  HTML: {
    color: "#0f0",
    name: "HTML",
    size: 250,
  },
  javascript: {
    color: "#0ff",
    name: "javascript",
    size: 200,
  },
};

const mock = new MockAdapter(axios);

afterEach(() => {
  mock.reset();
});

describe("Prueba de /api/top-langs", () => {
  it("debe procesar la solicitud", async () => {
    const req = {
      query: {
        username: "alvar3zjos3",
      },
    };
    const res = {
      setHeader: jest.fn(),
      send: jest.fn(),
    };
    mock.onPost("https://api.github.com/graphql").reply(200, data_langs);

    await topLangs(req, res);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/svg+xml");
    expect(res.send).toHaveBeenCalledWith(renderTopLanguages(langs));
  });

  it("debe funcionar con the query options", async () => {
    const req = {
      query: {
        username: "alvar3zjos3",
        hide_title: true,
        card_width: 100,
        title_color: "fff",
        icon_color: "fff",
        text_color: "fff",
        bg_color: "fff",
      },
    };
    const res = {
      setHeader: jest.fn(),
      send: jest.fn(),
    };
    mock.onPost("https://api.github.com/graphql").reply(200, data_langs);

    await topLangs(req, res);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/svg+xml");
    expect(res.send).toHaveBeenCalledWith(
      renderTopLanguages(langs, {
        hide_title: true,
        card_width: 100,
        title_color: "fff",
        icon_color: "fff",
        text_color: "fff",
        bg_color: "fff",
      }),
    );
  });

  it("debe renderizar error card on user data fetch error", async () => {
    const req = {
      query: {
        username: "alvar3zjos3",
      },
    };
    const res = {
      setHeader: jest.fn(),
      send: jest.fn(),
    };
    mock.onPost("https://api.github.com/graphql").reply(200, error);

    await topLangs(req, res);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/svg+xml");
    expect(res.send).toHaveBeenCalledWith(
      renderError({
        message: "Usuario no encontrado",
        secondaryMessage:
          "Asegúrate de que el nombre de usuario proporcionado no sea una organización",
      }),
    );
  });

  it("debe renderizar error card on incorrect layout input", async () => {
    const req = {
      query: {
        username: "alvar3zjos3",
        layout: ["pie"],
      },
    };
    const res = {
      setHeader: jest.fn(),
      send: jest.fn(),
    };
    mock.onPost("https://api.github.com/graphql").reply(200, data_langs);

    await topLangs(req, res);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/svg+xml");
    expect(res.send).toHaveBeenCalledWith(
      renderError({
        message: "Opciones de tarjeta no válidas",
      }),
    );
  });

  it("debe renderizar error card if username in blacklist", async () => {
    const req = {
      query: {
        username: "renovate-bot",
      },
    };
    const res = {
      setHeader: jest.fn(),
      send: jest.fn(),
    };
    mock.onPost("https://api.github.com/graphql").reply(200, data_langs);

    await topLangs(req, res);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/svg+xml");
    expect(res.send).toHaveBeenCalledWith(
      renderError({
        message: "Este nombre de usuario está en la lista negra",
        secondaryMessage: "Por favor, despliega tu propia instancia",
        renderOptions: { show_repo_link: false },
      }),
    );
  });

  it("debe renderizar error card if wrong locale provided", async () => {
    const req = {
      query: {
        username: "alvar3zjos3",
        locale: "chema",
      },
    };
    const res = {
      setHeader: jest.fn(),
      send: jest.fn(),
    };
    mock.onPost("https://api.github.com/graphql").reply(200, data_langs);

    await topLangs(req, res);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/svg+xml");
    expect(res.send).toHaveBeenCalledWith(
      renderError({
        message: "Algo salió mal",
        secondaryMessage: "Lenguaje no encontrado",
      }),
    );
  });

  it("debe tener proper cache", async () => {
    const req = {
      query: {
        username: "alvar3zjos3",
      },
    };
    const res = {
      setHeader: jest.fn(),
      send: jest.fn(),
    };
    mock.onPost("https://api.github.com/graphql").reply(200, data_langs);

    await topLangs(req, res);

    expect(res.setHeader).toHaveBeenCalledWith("Content-Type", "image/svg+xml");
    expect(res.setHeader).toHaveBeenCalledWith(
      "Cache-Control",
      `max-age=${CACHE_TTL.TOP_LANGS_CARD.DEFAULT}, ` +
        `s-maxage=${CACHE_TTL.TOP_LANGS_CARD.DEFAULT}, ` +
        `stale-while-revalidate=${DURATIONS.FIVE_MINUTES}`,
    );
  });
});
