import {
  afterEach,
  beforeEach,
  describe,
  expect,
  jest,
  test,
} from "@jest/globals";
import { readFileSync } from "node:fs";
import { availableLocales } from "../src/translations.js";
import { themes } from "../themes/index.js";
import { validOptions } from "../src/common/options.js";
import {
  cards,
  defaults,
  fieldsFor,
  links,
  readLink,
  validation,
} from "../web/model.js";

const catalog = { version: "1.8.0", locales: availableLocales, themes };
const origin = "https://dev-readme-stats.vercel.app";
const restore = (url) => readLink(new URL(url).hash, catalog);
const variants = Object.entries(cards).flatMap(([name, { layouts }]) =>
  layouts.map((layout) => [name, layout]),
);
test.each(variants)(
  "%s · %s mantiene el contrato de la API al volver a editar",
  (kind, layout) => {
    const values = { ...defaults(kind), layout };
    const groups = fieldsFor(kind, catalog);
    for (const field of Object.values(groups).flat()) {
      if (field.type === "number") {
        values[field.name] = String(field.min);
      }
      if (field.type === "color") {
        values[field.name] = "af25ce";
      }
      if (field.type === "checkbox" && field.name !== "include_all_commits") {
        values[field.name] = field.value;
      }
      if (field.type === "text") {
        values[field.name] = "web, app";
      }
      if (field.type === "select") {
        values[field.name] =
          field.name === "locale" ? "en" : Object.keys(field.options)[1];
      }
    }
    expect(validation(groups, values)).toBe("");
    const card = links(kind, values, origin);
    const url = new URL(card.url);
    expect(validOptions(kind, Object.fromEntries(url.searchParams))).toBe(true);
    expect(url.pathname).toBe(kind === "stats" ? "/api" : "/api/" + kind);
    expect(restore(card.edit)).toEqual({ kind, values });
  },
);

test("codifica caracteres especiales, sin parámetros para el idioma por defecto", () => {
  const values = {
    ...defaults("stats"),
    locale: "es",
    custom_title: 'A & B 😎 )<img src="x">',
  };
  const out = links("stats", values, origin);
  expect(out.url).not.toContain("locale=");
  expect(out.html).toContain("&amp;theme=github_dark");
  expect(out.markdown).not.toContain("<img");
  expect(restore(out.edit).values.custom_title).toEqual(values.custom_title);
  expect(
    restore(origin + "/#card=stats&layout=normal").values.show,
  ).toBeUndefined();
});

test("descarta rutas ajenas, colores, temas y claves inesperadas o incompatibles", () => {
  expect(restore(origin + "/#card=__proto__").values).toEqual(
    defaults("stats"),
  );
  const { values } = restore(
    origin +
      "/#card=stats&api_domain=test&token=x&layout=ciclos&theme=constructor&show=followers,x&bg_color=fff&custom_title=a%0Ab&hide_title=yes&repo=app",
  );
  expect(values).toEqual(defaults("stats"));
});

test.each([
  ["stats", { username: "" }],
  ["stats", { username: "../abc" }],
  ["pin", { repo: ".." }],
  ["gist", { id: "mal" }],
  ["wakatime", { username: "@" }],
  ["top-langs", { exclude_repo: "uno,,dos" }],
  ["stats", { include_repo: "owner/repo" }],
  ["top-langs", { langs_count: "1.5" }],
  ["stats", { border_radius: "101" }],
  ["stats", { custom_title: "a".repeat(81) }],
  ["stats", { commits_year: "2020", include_all_commits: "true" }],
  [
    "stats",
    { hide_rank: "true", show: "", hide: "commits,stars,prs,issues,contribs" },
  ],
])("marca los datos inválidos en %s con %o", (kind, changes) => {
  expect(
    validation(fieldsFor(kind, catalog), { ...defaults(kind), ...changes }),
  ).not.toBe("");
});

const svg =
  '<svg xmlns="http://www.w3.org/2000/svg"><style>.card {fill: red}</style><g data-testid="main-card-body" style="fill: red"/></svg>';
const report = svg.replace(
  "/></svg>",
  ">" +
    ["current", "reference"]
      .flatMap((prefix) =>
        ["commits", "prs", "reviews", "issues"].map(
          (key) => `<text data-testid="${prefix}-${key}">1</text>`,
        ),
      )
      .join("") +
    "</g></svg>",
);
const image = (xml = svg, type = "image/svg+xml") => ({
  ok: true,
  headers: { get: () => type },
  blob: async () => ({ text: async () => xml, size: xml.length }),
});
const get = (id) => document.getElementById(id);
const query = (key) => document.querySelector(key);
const input = (el, value) => {
  el.value = value;
  el.dispatchEvent(new Event("input"));
};
const advance = async (ms = 0) => jest.advanceTimersByTimeAsync(ms);
const state = () => get("state").dataset.state;
const bootstrap = async () => {
  await import("../web/app.js");
  await advance(5);
};

describe("Editor en el navegador", () => {
  let send, write;
  beforeEach(() => {
    jest.resetModules();
    jest.useFakeTimers();
    history.replaceState(null, "", "/");
    const html = readFileSync("web/index.html", "utf8");
    document.body.replaceChildren(
      ...new DOMParser().parseFromString(html, "text/html").body.children,
    );
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
    URL.createObjectURL = jest.fn().mockReturnValue("blob:card");
    URL.revokeObjectURL = jest.fn();
    send = jest
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => catalog })
      .mockImplementation((path) =>
        Promise.resolve(image(path.startsWith("/api/history?") ? report : svg)),
      );
    globalThis.fetch = send;
    write = jest.fn().mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: write },
      configurable: true,
    });
  });
  afterEach(() => {
    jest.useRealTimers();
    window.onhashchange = null;
  });

  test("carga tarjeta, enlace, código y descarga de la misma vista", async () => {
    await bootstrap();
    expect(state()).toBe("ready");
    expect(get("version").textContent).toBe("v1.8.0");
    expect(get("downloadCard").href).toBe(get("image").src);
    expect(get("snippet").value).toContain("![Estadísticas de alvar3zjos3]");
    get("copyCode").click();
    expect(write).toHaveBeenCalledWith(get("snippet").value);
    query('[data-format="html"]').click();
    expect(get("snippet").value).toContain('<img src="');
    query('[data-format="url"]').click();
    expect(get("snippet").value).toContain(location.origin + "/api?");
    get("share").click();
    expect(write.mock.calls.at(-1)[0]).toContain("/#card=stats&username=");
    get("light").click();
    expect(query(".stage").classList.contains("light")).toBe(true);
    get("expandCard").click();
    expect(get("large").open).toBe(true);
    query("#large button").click();
    expect(get("large").open).toBe(false);
    write.mockRejectedValueOnce(new Error());
    get("share").click();
    await advance();
    expect(get("snippet").value).toContain("#card=stats");
    expect(get("notice").textContent).toContain("seleccionado");
    get("preview").scrollIntoView = jest.fn();
    get("jump").click();
    get("toCode").click();
    expect(document.activeElement).toBe(get("snippet"));
    expect(
      get("settings").dispatchEvent(new Event("submit", { cancelable: true })),
    ).toBe(false);
  });

  test("aplica preferencias, busca temas y restablece los colores", async () => {
    await bootstrap();
    get("browse").click();
    expect(get("themes").children).toHaveLength(Object.keys(themes).length);
    input(get("search"), "sin coincidencias");
    expect(get("count").textContent).toMatch(/Sin resultados/);
    input(get("search"), "ambient gradient");
    query("#themes button").click();
    expect(get("picker").open).toBe(false);
    expect(get("currentTheme").textContent).toBe("Ambient gradient");
    query('#swatches [aria-label="Default"]').click();
    query("#layouts button:nth-child(2)").click();
    input(query('[name="title_color"]'), "#ff0000");
    query('[name="hide"][value="stars"]').click();
    query('[name="show"][value="followers"]').click();
    const locale = query('[name="locale"]');
    locale.value = "fr";
    locale.dispatchEvent(new Event("change"));
    await advance(500);
    for (const word of [
      "layout=portada",
      "theme=default",
      "locale=fr",
      "title_color=ff0000",
      "hide=stars",
    ]) {
      expect(get("snippet").value).toContain(word);
    }
    expect(get("snippet").value).not.toContain("show=");
    query('[name="title_color"]')
      .closest(".color")
      .querySelector("button")
      .click();
    input(query('[name="commits_year"]'), "2020");
    query('[name="include_all_commits"]').click();
    expect(query('[name="commits_year"]').disabled).toBe(true);
    await advance();
    expect(get("snippet").value).not.toMatch(/title_color|commits_year/);
    get("resetCard").click();
    await advance();
    expect(get("snippet").value).toContain("theme=github_dark");
    expect(URL.revokeObjectURL).toHaveBeenCalled();
  });

  test("aísla los borradores y solo traslada el usuario entre cuentas de GitHub", async () => {
    await bootstrap();
    input(query('[name="username"]'), "octocat");
    get("type-pin").click();
    expect(query('[name="username"]').value).toBe("octocat");
    get("type-wakatime").click();
    expect(query('[name="username"]').value).toBe("alvar3zjos3");
    get("type-gist").click();
    expect(query('[name="username"]')).toBeNull();
    get("type-stats").click();
    await advance();
    expect(get("snippet").value).toContain("username=octocat");
    history.replaceState(
      null,
      "",
      "/#card=top-langs&layout=pie&username=alvar3zjos3",
    );
    window.onhashchange();
    await advance();
    expect(get("snippet").value).toContain("layout=pie");
    input(query('[name="username"]'), "");
    expect(state()).toBe("invalid");
    expect(get("copyCode").disabled).toBe(true);
  });

  test("agrupa las pulsaciones y descarta respuestas tardías", async () => {
    let finish;
    send.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    await bootstrap();
    input(query('[name="username"]'), "ab");
    input(query('[name="username"]'), "abc");
    await advance(350);
    expect(send).toHaveBeenCalledTimes(2);
    await advance(100);
    expect(send).toHaveBeenCalledTimes(3);
    finish(image());
    await advance();
    expect(get("snippet").value).toContain("username=abc");
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
  });

  test.each([
    { ok: false },
    image(svg, "text/html"),
    image("<svg/>"),
    image(svg.replace("<svg ", '<svg data-card-error="true" ')),
    image("x".repeat(2000001)),
    image(svg.replace("</svg>", "<script/></svg>")),
  ])("rechaza el fallo %#[HTTP o SVG] y permite reintentar", async (failed) => {
    await bootstrap();
    send.mockResolvedValueOnce(failed);
    get("type-wakatime").click();
    await advance();
    expect(state()).toBe("error");
    expect(get("image").src).toBe("blob:card");
    expect(get("copyCode").disabled).toBe(true);
    expect(get("downloadCard").hidden).toBe(true);
    get("retry").click();
    await advance();
    expect(state()).toBe("ready");
  });

  test("avisa si la primera respuesta supera el plazo", async () => {
    send.mockImplementationOnce(
      (path, { signal }) =>
        new Promise((resolve) =>
          signal.addEventListener("abort", () => resolve(image())),
        ),
    );
    await bootstrap();
    await advance(15000);
    expect(state()).toBe("error");
    expect(get("state").textContent).toContain("No se pudo");
  });
  test("recupera el catálogo tras un error temporal", async () => {
    send
      .mockReset()
      .mockResolvedValueOnce({ ok: false })
      .mockResolvedValueOnce({ ok: true, json: async () => catalog })
      .mockResolvedValue(image());
    await bootstrap();
    expect(state()).toBe("error");
    get("retry").click();
    await advance(5);
    expect(state()).toBe("ready");
  });
  test("explica el acceso restringido y recupera la comparación por periodos", async () => {
    const denied = image(
      '<svg xmlns="http://www.w3.org/2000/svg" data-card-error="true"><text data-testid="message"><tspan>Este nombre de usuario no est&#225; en la lista blanca</tspan><tspan>Texto externo</tspan></text></svg>',
    );
    await bootstrap();
    send.mockResolvedValueOnce(denied);
    input(query('[name="username"]'), "octocat");
    await advance(450);
    expect(get("state").textContent).toContain("no está autorizada");
    input(query('[name="username"]'), "alvar3zjos3");
    get("type-history").click();
    await advance(450);
    send.mockResolvedValueOnce(denied);
    input(query('[name="compare_user"]'), "octocat");
    await advance(450);
    expect(state()).toBe("error");
    expect(get("state").textContent).toContain("Borra la segunda");
    expect(get("state").textContent).not.toContain("Texto externo");
    expect(get("copyCode").disabled).toBe(true);
    expect(get("image").hidden).toBe(false);
    input(query('[name="compare_user"]'), "");
    await advance(450);
    expect(state()).toBe("ready");
    expect(get("snippet").value).not.toContain("compare_user");
  });
  test("revalida 30 → 90 → 30 y separa el formato de los ajustes del enlace", async () => {
    await bootstrap();
    get("type-history").click();
    for (const days of ["30", "90", "30"]) {
      if (query('[name="days"]').value !== days) {
        query(`#presets button[value="${days}"]`).click();
      }
      await advance(450);
      const [path, options] = send.mock.calls.at(-1);
      expect(options.cache).toBe("no-cache");
      expect(path).toContain("&days=" + days);
      expect(path).toContain("&v=1.8.0");
      expect(get("snippet").value).toContain(location.origin + path);
      get("share").click();
      expect(write.mock.calls.at(-1)[0]).not.toContain("&v=");
    }
  });
  test.each([svg, report.replace("reference-prs", "otro")])(
    "no publica el historial anterior ni un informe incompleto %#",
    async (xml) => {
      await bootstrap();
      send.mockResolvedValueOnce(image(xml));
      get("type-history").click();
      await advance(450);
      expect(state()).toBe("error");
      expect(get("downloadCard").hidden).toBe(true);
      expect(get("copyCode").disabled).toBe(true);
      get("retry").click();
      await advance(450);
      expect(state()).toBe("ready");
    },
  );
  test("explora periodos, una fecha cerrada y otra cuenta desde el informe", async () => {
    await bootstrap();
    get("type-history").click();
    query("#presets button").click();
    expect(query('[name="days"]').value).toBe("7");
    input(query('[name="end_date"]'), "2024-02-29");
    await advance(450);
    expect(get("periodNote").textContent).toContain("2024-02-23");
    expect(get("snippet").value).toContain("/api/history?");
    input(query('[name="compare_user"]'), "alvar3zjos3");
    expect(state()).toBe("invalid");
    input(query('[name="compare_user"]'), "octocat");
    input(query('[name="end_date"]'), "");
    await advance(450);
    expect(get("snippet").value).toContain("compare_user=octocat");
    expect(get("snippet").value).not.toContain("end_date=");
    input(query('[name="days"]'), "");
    expect(state()).toBe("invalid");
    input(query('[name="days"]'), "30");
    input(query('[name="end_date"]'), "2008-01-03");
    expect(state()).toBe("invalid");
  });
  test("edita, guarda, reutiliza y elimina colores y tipografía", async () => {
    localStorage.clear();
    await bootstrap();
    query('#fontPicker [data-value="serif"]').click();
    input(get("accent"), "#fa5c11");
    query(".paletteTools button").click();
    expect(get("currentTheme").textContent).toBe("Personalizado");
    expect(get("contrast").textContent).toContain("Texto");
    const color = query('[name="title_color"]').value;
    input(query('[name="text_color"]'), query('[name="bg_color"]').value);
    expect(get("contrast").textContent).toContain("Se recomienda");
    query(".paletteTools button").click();
    const name = query(".saveTheme input");
    query(".saveTheme button").click();
    expect(query('#colors [role="status"]').textContent).toContain("nombre");
    input(name, "Tinta ✨");
    name.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(get("savedStyles").textContent).toContain("Tinta");
    query(".paletteTools button:last-child").click();
    expect(query('[name="title_color"]').value).not.toBe(color);
    get("resetCard").click();
    query("#savedStyles button").click();
    await advance();
    expect(get("snippet").value).toContain("font=serif");
    expect(get("snippet").value).toContain("title_color=" + color.slice(1));
    expect(get("snippet").value).not.toContain("Tinta");
    query("#savedStyles button:last-child").click();
    expect(get("savedStyles").children).toHaveLength(0);
    const block = jest
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw Error();
      });
    input(query(".saveTheme input"), "Tinta");
    query(".saveTheme button").click();
    expect(query('#colors [role="status"]').textContent).toContain(
      "no permite",
    );
    block.mockRestore();
    localStorage.clear();
  });
  test("reordena y comparte una composición y limpia las columnas al cambiar de diseño", async () => {
    await bootstrap();
    query('[name="show_icons"]').click();
    expect(get("iconStyles").hidden).toBe(true);
    query('[name="show_icons"]').click();
    query('#iconStyles [data-value="badge"]').click();
    query('#columns [data-value="3"]').click();
    query("#layouts button").click();
    query("#order li:first-child button:last-child").click();
    expect(query("#order span").textContent).toBe("Commits");
    await advance();
    get("share").click();
    const link = write.mock.calls.at(-1)[0];
    const { values } = restore(link);
    expect(values).toMatchObject({
      columns: "3",
      order: "commits,stars,prs,issues,contribs,followers",
      icon_style: "badge",
    });
    query("#layouts button:nth-child(2)").click();
    expect(get("columnPicker").hidden).toBe(true);
    await advance();
    expect(get("snippet").value).not.toContain("columns");
    expect(
      restore(origin + "/#card=stats&layout=normal&columns=1&order=prs,prs")
        .values,
    ).not.toHaveProperty("columns");
    expect(
      restore(origin + "/#card=stats&order=stars,constructor").values,
    ).not.toHaveProperty("order");
  });
});
