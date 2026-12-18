import { afterEach, describe, expect, it } from "@jest/globals";
import "@testing-library/jest-dom";
import axios from "axios";
import MockAdapter from "axios-mock-adapter";
import { fetchRepo } from "../src/fetchers/repo.js";

const data_repo = {
  repository: {
    name: "convoychat",
    isPrivate: false,
    stargazerCount: 38000,
    description: "Help us take over the world! React + TS + GraphQL Chat App",
    primaryLanguage: {
      color: "#2b7489",
      id: "MDg6TGFuZ3VhZ2UyODc=",
      name: "TypeScript",
    },
    forkCount: 100,
  },
};

const data_user = {
  data: {
    repository: data_repo.repository,
  },
};

const mock = new MockAdapter(axios);

afterEach(() => {
  mock.reset();
});

describe("Prueba de fetchRepo", () => {
  it.each(["dev", "org"])(
    "recupera un repositorio público de %s",
    async (owner) => {
      mock.onPost("https://api.github.com/graphql").reply(200, data_user);
      const repo = await fetchRepo(owner, "convoychat");
      expect(JSON.parse(mock.history.post[0].data).variables.login).toBe(owner);
      expect(repo).toStrictEqual({ ...data_repo.repository, starCount: 38000 });
    },
  );

  it.each([
    null,
    { ...data_repo.repository, isPrivate: true },
    { ...data_repo.repository, isPrivate: undefined },
  ])(
    "rechaza datos sin visibilidad pública confirmada (%j)",
    async (repository) => {
      mock.onPost().reply(200, { data: { repository } });
      await expect(fetchRepo("dev", "repo")).rejects.toThrow(
        "Repositorio no encontrado",
      );
    },
  );

  it("rechaza una respuesta parcial con errores", async () => {
    mock.onPost().reply(200, { ...data_user, errors: [{ type: "FORBIDDEN" }] });
    await expect(fetchRepo("dev", "repo")).rejects.toThrow(
      "Repositorio no encontrado",
    );
  });
});

it("pide solo el contador público necesario para el pin", async () => {
  mock.onPost().reply(200, data_user);
  await fetchRepo("dev", "convoychat");
  const { query } = JSON.parse(mock.history.post[0].data);
  expect(query).toContain("stargazerCount");
  expect(query).not.toContain("stargazers {");
});
