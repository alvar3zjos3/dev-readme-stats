import {
  contrast,
  generate,
  readStyles,
  saveStyle,
  storeStyles,
} from "./studio.js";
import { periods } from "../src/history/period.js";
import {
  cards,
  fonts,
  iconStyles,
  metricLabels,
  palette,
  defaults,
  fieldsFor,
  links,
  readLink,
  validation,
} from "./model.js";

const get = (id) => document.getElementById(id);
const node = (tag, text = "") => {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
};
const svgElement = (name, attributes) => {
  const el = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attributes)) {
    el.setAttribute(key, value);
  }
  return el;
};
const icon = (name) => {
  const el = svgElement("svg", { "aria-hidden": true });
  el.append(svgElement("use", { href: "#" + name }));
  return el;
};
const button = (label, selected, action) => {
  const el = node("button", label);
  el.type = "button";
  el.setAttribute("aria-pressed", selected);
  el.onclick = action;
  return el;
};
const pressed = (container, target) => {
  for (const el of container.children) {
    el.setAttribute("aria-pressed", el === target);
  }
};

// Siluetas de los diseños, independientes de los datos del perfil.
const layouts = {
  tendencia: ["Evolución", "M2 19l11-12 9 8 10-10 9 6M2 23h39"],
  barras: ["Comparativa", "M3 4H40M3 8H23M3 16H15M3 20H32"],
  panel: [
    "Panel",
    "M10 19a7 7 0 1 1 1 0M23 7h6m5 0h6M23 12h6m5 0h6M23 17h6m5 0h6",
  ],
  portada: ["Portada", "M3 6h21M3 11h12M3 18h6m5 0h6m5 0h6M34 10l4-6 4 6-4 5Z"],
  normal: ["Clásico", "M3 5h19M3 12h12M3 19h19M34 18a6 6 0 1 1 1 0"],
  atlas: ["Atlas", "M3 5h19v14H3zm19 0h18v8H22zm0 8h18v6H22zm11 0v6"],
  compact: ["Compacto", "M3 6h37M3 13h8m7 0h8m7 0h7M3 19h8m7 0h8"],
  pie: ["Sectores", "M22 3a9 9 0 1 0 9 9h-9ZM26 2v6h6Z"],
  donut: [
    "Anillo",
    "M11 20a8 8 0 1 1 1 0M11 15a3 3 0 1 1 1 0M26 6h14m-14 6h14m-14 6h14",
  ],
  "donut-vertical": ["Vertical", "M22 14a6 6 0 1 1 1 0M8 20h12m5 0h12"],
  ficha: ["Ficha", "M3 3h37v18H3zM14 3v18M20 9h13m-13 6h8"],
  editor: ["Editor", "M3 5h1m0 7h1m-1 7h1M12 5h28m-23 7h18m-23 7h15"],
  ciclos: [
    "Ciclos",
    "M13 21a9 9 0 1 1 9-9M13 16a4 4 0 1 1 4-4M28 6h11m-11 6h8m-8 6h11",
  ],
};
const sections = {
  content: ["layers", "Contenido"],
  colors: ["palette", "Crear y guardar temas"],
  composition: ["tiles", "Composición e iconos"],
  metrics: ["chart", "Métricas"],
  appearance: ["tiles", "Apariencia e idioma"],

  filters: ["filter", "Filtros de repositorios"],
};
const favorites = [
  "github_dark",
  "default",
  "radical",
  "gruvbox",
  "tokyonight",
  "dracula",
  "vue-dark",
  "nord",
];
const nameOf = (key) =>
  key === "github_dark"
    ? "GitHub Dark"
    : key.replaceAll("_", " ").replace(/^\w/, (l) => l.toUpperCase());
const color = (value) =>
  /^[a-f\d]{3,4}$|^[a-f\d]{6}([a-f\d]{2})?$/i.test(value)
    ? "#" + value
    : "#191919";
const displayNames = new Intl.DisplayNames(["es"], { type: "language" });
const languages = { cn: "zh", kr: "ko", np: "ne", se: "sv" };
const localeName = (code) => nameOf(displayNames.of(languages[code] || code));

const status = (state, text) => {
  get("state").dataset.state = state;
  get("state").textContent = text;
  get("retry").hidden = state !== "error";
};

const restricted = new Error("Cuenta no autorizada");
const checkedImage = async (response, card) => {
  if (
    !response.ok ||
    !response.headers.get("content-type")?.startsWith("image/svg+xml")
  ) {
    throw new Error();
  }
  const blob = await response.blob();
  if (blob.size > 2000000) {
    throw new Error();
  }
  // El XML de inspección no debe cargar estilos bajo la política de la página.
  // El navegador recibe el SVG original exclusivamente como imagen.
  const xml = (await blob.text()).replace(
    /(<\/?|\s)style(?=>|=)/g,
    "$1data-svg-style",
  );
  const doc = new DOMParser().parseFromString(xml, "image/svg+xml");
  if (
    doc.querySelector(
      'svg[data-card-error="true"] [data-testid="message"] tspan',
    )?.textContent === "Este nombre de usuario no está en la lista blanca"
  ) {
    throw restricted;
  }
  if (
    doc.doctype ||
    doc.documentElement.localName !== "svg" ||
    doc.documentElement.namespaceURI !== "http://www.w3.org/2000/svg" ||
    doc.querySelector(
      "[data-card-error],parsererror,script,foreignObject,[href],[onload],[onerror]",
    ) ||
    !doc.querySelector('g[data-testid="main-card-body"]') ||
    (card === "history" &&
      ["commits", "prs", "reviews", "issues"].some(
        (key) =>
          !doc.querySelector(`[data-testid="current-${key}"]`) ||
          !doc.querySelector(`[data-testid="reference-${key}"]`),
      ))
  ) {
    throw new Error();
  }
  return blob;
};

const start = (catalog) => {
  const initial = readLink(location.hash, catalog);
  let kind = initial.kind;
  const drafts = new Map([[kind, initial.values]]);
  let values = initial.values;
  let fields;
  let current;
  let objectUrl;
  let timer;
  let pending;
  let format = "markdown";
  const version = `v${catalog.version}`;
  get("version").textContent = version;
  get("version").href =
    "https://github.com/alvar3zjos3/dev-readme-stats/releases/tag/" + version;

  const snippet = () => {
    get("snippet").value = current?.[format] || "";
    get("notice").textContent = "";
  };
  const publish = (output) => {
    current = output;
    snippet();
    get("share").disabled =
      get("copyCode").disabled =
      get("expandCard").disabled =
        !current;
    get("downloadCard").hidden = !current;
  };
  const request = async (target, controller) => {
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const card = kind;
      const response = await fetch(target.path, {
        cache: "no-cache",
        signal: controller.signal,
        redirect: "error",
      });
      const blob = await checkedImage(response, card);
      if (controller !== pending) {
        return;
      }
      if (controller.signal.aborted) {
        throw new Error();
      }
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
      objectUrl = URL.createObjectURL(blob);
      get("image").src = objectUrl;
      get("image").alt = target.label;
      get("image").hidden = false;
      get("downloadCard").href = objectUrl;
      get("downloadCard").download = `dev-readme-${kind}.svg`;
      publish(target);
      status("ready", "Actualizada");
    } catch (error) {
      if (controller === pending) {
        const hint =
          error === restricted
            ? kind === "history" && values.compare_user
              ? "Ambas cuentas deben estar autorizadas. Borra la segunda para comparar periodos."
              : "Esta cuenta no está autorizada en este servidor."
            : kind === "wakatime"
              ? "Comprueba que los tiempos de WakaTime sean públicos."
              : "Comprueba los datos y vuelve a intentarlo.";
        status(
          "error",
          `${objectUrl ? "Se conserva la tarjeta anterior." : "No se pudo cargar la tarjeta."} ${hint}`,
        );
      }
    } finally {
      clearTimeout(timeout);
    }
  };
  const refresh = (delay = 0) => {
    clearTimeout(timer);
    pending?.abort();
    pending = null;
    publish(null);
    const message = validation(fields, values);
    if (kind === "history") {
      const spans = periods({
        ...values,
        end_date: values.end_date || undefined,
      });
      const note = get("periodNote");
      note.textContent =
        message ||
        `${spans.current.start} – ${spans.current.end} UTC. ` +
          (values.compare_user
            ? `Frente a @${values.compare_user} en las mismas fechas.`
            : `Periodo anterior de ${spans.reference.start} a ${spans.reference.end}.`);
      for (const el of get("presets").children) {
        el.setAttribute("aria-pressed", el.value === values.days);
      }
    }
    if (message) {
      status(
        "invalid",
        message + (objectUrl ? " Se muestra la tarjeta anterior." : ""),
      );
      return;
    }
    const target = links(kind, values, location.origin, catalog.version);
    status("loading", "Actualizando…");
    timer = setTimeout(() => {
      pending = new AbortController();
      request(target, pending);
    }, delay);
  };
  let renderOrder, updateContrast, swatches;
  const setField = (name, value, delay = 0) => {
    values[name] = value;
    if (kind === "stats" && (name === "show" || name === "hide")) {
      renderOrder();
    }
    if (name === "show_icons") {
      get("iconStyles").hidden = value === "false";
    }
    if (name === "layout" && kind === "stats") {
      delete values.columns;
      get("columnPicker").hidden = value !== "panel";
      pressed(get("columns"), get("columns").firstElementChild);
    }
    refresh(delay);
  };
  const inputFor = (field) => {
    const { name, label, type, options, placeholder, min, max, limit } = field;
    const wrap = node("label", label);
    const input = node(options ? "select" : "input");
    input.name = name;
    if (options) {
      const entries =
        name === "locale"
          ? options
              .map((code) => [code, localeName(code)])
              .sort((a, b) => a[1].localeCompare(b[1], "es"))
          : Object.entries(options);
      for (const [key, title] of entries) {
        input.add(new Option(title, key));
      }
      input.value = values[name] || (name === "locale" ? "es" : "");
      input.onchange = () => setField(name, input.value);
    } else if (type === "checkbox") {
      input.type = type;
      input.checked = values[name] === field.value;
      input.onchange = () => {
        if (name === "include_all_commits") {
          const year = get("settings").elements.namedItem("commits_year");
          year.disabled = input.checked;
          if (input.checked) {
            values.commits_year = year.value = "";
          }
        }
        setField(name, input.checked ? field.value : "");
      };
      wrap.className = "check";
      wrap.prepend(input);
      return wrap;
    } else {
      input.type = type || "text";
      input.autocomplete = "off";
      input.spellcheck = false;
      input.value = values[name] || "";
      input.placeholder = placeholder || `${min} – ${max}`;
      if (field.pattern) {
        input.placeholder = field.value;
        input.autocapitalize = "off";
        wrap.className = "identity";
        wrap.append(icon(name === "username" ? "user" : cards[kind].icon));
      }
      if (type === "date") {
        input.max = max;
      } else if (type === "number") {
        input.min = min;
        input.max = max;
        input.disabled =
          name === "commits_year" &&
          !!values.include_all_commits &&
          !values.commits_year;
      } else {
        input.maxLength = limit || 100;
      }
      input.oninput = () => {
        const value = input.value.trim();
        input.setAttribute(
          "aria-invalid",
          field.pattern ? !field.pattern.test(value) : !input.validity.valid,
        );
        setField(name, value, 400);
      };
    }
    wrap.append(input);
    return wrap;
  };
  const metrics = ({ name, items }) => {
    const group = node("div");
    for (const [key, label] of Object.entries(items)) {
      const wrap = node("label", label);
      const input = node("input");
      input.type = "checkbox";
      input.name = name;
      input.value = key;
      input.checked =
        (values[name] || "").split(",").includes(key) === (name === "show");
      input.onchange = () =>
        setField(
          name,
          Array.from(group.querySelectorAll("input"))
            .filter((el) => el.checked === (name === "show"))
            .map((el) => el.value)
            .join(","),
        );
      wrap.className = "check";
      wrap.prepend(input);
      group.append(wrap);
    }
    return group;
  };
  const colorField = ({ name, label }) => {
    const wrap = node("div");
    wrap.className = "color";
    const field = node("label", label);
    const input = node("input");
    input.type = "color";
    input.name = name;
    const clear = node("button", "Del tema");
    clear.type = "button";
    clear.setAttribute(
      "aria-label",
      `Restaurar color de ${label.toLowerCase()}`,
    );
    const sync = () => {
      const theme = catalog.themes[values.theme];
      const hex =
        values[name] ||
        theme[name] ||
        (name === "ring_color" ? theme.title_color : "e4e2e2");
      const value = color(hex.split(",").at(-1));
      input.value =
        value.length <= 5
          ? "#" + [...value.slice(1, 4)].map((ch) => ch + ch).join("")
          : value.slice(0, 7);
      clear.disabled = !values[name];
      clear.textContent = values[name] ? "Restaurar" : "Del tema";
    };
    sync();
    input.oninput = () => {
      setField(name, input.value.slice(1), 250);
      sync();
      updateContrast();
    };
    clear.onclick = () => {
      setField(name, "");
      sync();
      updateContrast();
    };
    field.prepend(input);
    wrap.append(field, clear);
    return wrap;
  };
  const actions = (label, fn) => {
    const el = node("button", label);
    el.type = "button";
    el.onclick = fn;
    return el;
  };
  const choices = (name, list, group) => {
    group.setAttribute("role", "group");
    group.setAttribute(
      "aria-label",
      {
        font: "Tipografía",
        icon_style: "Iconos de las métricas",
        columns: "Columnas del panel",
      }[name],
    );
    group.className = "choices";
    group.replaceChildren(
      ...Object.entries(list).map(([key, label]) => {
        const el = button(label, (values[name] || "") === key, () => {
          pressed(group, el);
          setField(name, key);
        });
        el.dataset.value = key;
        if (name === "font") {
          const sample = node("span", "Aa");
          sample.setAttribute("aria-hidden", "true");
          el.prepend(sample);
        }
        return el;
      }),
    );
  };
  renderOrder = () => {
    const order = get("order");
    const keys = [
      ...new Set([
        ...(values.order || "").split(","),
        ...Object.keys(metricLabels),
      ]),
    ].filter(
      (id) =>
        id &&
        (Object.hasOwn(fields.metrics[0].items, id)
          ? !values.hide?.split(",").includes(id)
          : values.show?.split(",").includes(id)),
    );
    order.replaceChildren(
      ...keys.map((id, i) => {
        const row = node("li");
        row.append(node("span", metricLabels[id]));
        for (const delta of [-1, 1]) {
          const to = i + delta;
          const el = actions(delta < 0 ? "↑" : "↓", () => {
            [keys[i], keys[to]] = [keys[to], keys[i]];
            setField("order", keys.join(","));
            renderOrder();
            get("order")
              .children[to].querySelector("button:not(:disabled)")
              .focus({ preventScroll: true });
          });
          el.setAttribute(
            "aria-label",
            (delta < 0 ? "Subir " : "Bajar ") + metricLabels[id],
          );
          el.disabled = to < 0 || to >= keys.length;
          row.append(el);
        }
        return row;
      }),
    );
  };
  const compose = (body) => {
    const icons = node("div");
    icons.id = "iconStyles";
    icons.hidden = values.show_icons === "false";
    choices("icon_style", iconStyles, icons);
    const columns = node("div");
    columns.id = "columns";
    choices("columns", { "": "Auto", 1: "1", 2: "2", 3: "3" }, columns);
    columns.prepend(columns.querySelector('[data-value=""]'));
    const grid = node("div");
    grid.id = "columnPicker";
    grid.hidden = values.layout !== "panel";
    grid.append(node("span", "Columnas del panel"), columns);
    const order = node("ol");
    order.id = "order";
    body.append(
      inputFor(fields.content.find((field) => field.name === "show_icons")),
      icons,
      grid,
      node("span", "Orden de lectura"),
      order,
    );
    renderOrder();
  };

  const keys = Object.keys(palette);
  let library = readStyles(catalog.themes, keys);
  updateContrast = () => {
    get("currentTheme").textContent = fields.colors.some(
      (field) => values[field.name],
    )
      ? "Personalizado"
      : nameOf(values.theme);
    const hex = (key) =>
      get("colors").querySelector(`[name="${key}"]`).value.slice(1);
    const theme = catalog.themes[values.theme];
    const solid = ["bg_color", "title_color", "text_color"].every((key) =>
      /^(?:[\da-f]{3}|[\da-f]{6})$/i.test(values[key] || theme[key]),
    );
    const ratio = (key) => contrast(hex("bg_color"), hex(key));
    get("contrast").textContent = solid
      ? `Contraste · Texto ${ratio("text_color").toFixed(2)}:1 · Título ${ratio("title_color").toFixed(2)}:1. ${Math.min(ratio("text_color"), ratio("title_color")) < 4.5 ? "Se recomienda al menos 4,5:1." : ""}`
      : "El cálculo de contraste requiere colores sólidos y opacos.";
  };
  const renderColors = () => {
    const target = get("colors");
    const tools = node("div");
    tools.className = "paletteTools";
    const label = node("label", "Acento");
    const seed = node("input");
    seed.type = "color";
    seed.id = "accent";
    seed.value = "#72bcff";
    label.prepend(seed);
    tools.append(label);
    const chips = node("div");
    chips.id = "chips";
    const report = node("small");
    report.id = "contrast";
    const sync = () => {
      chips.replaceChildren(...fields.colors.map(colorField));
      updateContrast();
    };
    for (const light of [false, true]) {
      tools.append(
        actions(light ? "Crear claro" : "Crear oscuro", () => {
          const colors = generate(seed.value.slice(1), light);
          for (const { name } of fields.colors) {
            values[name] = colors[name];
          }
          sync();
          refresh();
        }),
      );
    }
    const saved = node("div");
    saved.id = "savedStyles";
    const form = node("div");
    form.className = "saveTheme";
    const title = node("input");
    title.placeholder = "Nombre del tema";
    title.setAttribute("aria-label", title.placeholder);
    title.maxLength = 32;
    const message = node("small");
    message.setAttribute("role", "status");
    let list;
    const commit = (next, text) => {
      if (!storeStyles(next)) {
        message.textContent =
          "El navegador no permite guardar temas en este dispositivo.";
        return;
      }
      library = next;
      title.value = "";
      message.textContent = text;
      list();
    };
    list = () =>
      saved.replaceChildren(
        ...library.map((style) => {
          const row = node("div");
          const apply = actions(style.name, () => {
            values.theme = style.theme;
            values.font = style.font;
            for (const { name } of fields.colors) {
              values[name] = style[name] || "";
            }
            choices("font", fonts, get("fontPicker"));
            swatches();
            sync();
            refresh();
            message.textContent = "Tema aplicado.";
          });
          const mark = node("span");
          mark.className = "swatch";
          const theme = catalog.themes[style.theme];
          mark.style.background = `linear-gradient(135deg,${color(style.bg_color || theme.bg_color.split(",").at(-1))} 50%,${color(style.title_color || theme.title_color)} 50%)`;
          apply.prepend(mark);
          const remove = actions("Eliminar", () =>
            commit(
              library.filter((s) => s !== style),
              "Tema eliminado.",
            ),
          );
          remove.setAttribute("aria-label", "Eliminar " + style.name);
          row.append(apply, remove);
          return row;
        }),
      );
    const save = actions("Guardar", () => {
      const next = saveStyle(library, title.value.trim(), values, keys);
      if (typeof next === "string") {
        message.textContent = next;
        return;
      }
      commit(next, "Tema guardado en este navegador.");
    });
    title.onkeydown = (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        save.click();
      }
    };
    form.append(title, save);
    target.replaceChildren(
      tools,
      chips,
      report,
      node("span", "Mis temas · En este navegador"),
      form,
      message,
      saved,
    );
    sync();
    list();
  };

  const options = () => {
    get("options").replaceChildren();
    for (const [id, [symbol, label]] of Object.entries(sections)) {
      if (id === "composition" ? kind !== "stats" : !fields[id]?.length) {
        continue;
      }
      const details = node("details");
      const summary = node("summary", label);
      summary.prepend(icon(symbol));
      const body = node("div");
      body.id = id;
      details.append(summary, body);
      get("options").append(details);
      if (id === "colors") {
        renderColors();
      } else if (id === "composition") {
        compose(body);
      } else {
        body.append(
          ...fields[id]
            .filter((field) => field.name !== "show_icons")
            .map(id === "metrics" ? metrics : inputFor),
        );
      }
    }
  };

  const themeButton = (key, full) => {
    const selected = key === values.theme;
    const label = nameOf(key);
    const el = button(full ? label : "", selected, () => {
      get("picker").close();
      for (const field of fields.colors) {
        delete values[field.name];
      }
      setField("theme", key);
      renderColors();
      swatches();
      if (!full) {
        get("swatches")
          .querySelector('[aria-pressed="true"]')
          .focus({ preventScroll: true });
      }
    });
    el.title = label;
    el.setAttribute("aria-label", label);
    const mark = node("span");
    mark.className = "swatch";
    const theme = catalog.themes[key];
    mark.style.background = `linear-gradient(135deg,${color(theme.bg_color.split(",").at(-1))} 50%,${color(theme.title_color)} 50%)`;
    if (selected) {
      mark.append(icon("tick"));
    }
    el.prepend(mark);
    return el;
  };
  swatches = () => {
    const keys = [
      ...new Set([
        ...(favorites.includes(values.theme) ? [] : [values.theme]),
        ...favorites,
      ]),
    ].slice(0, 8);

    get("swatches").replaceChildren(
      ...keys.map((key) => themeButton(key, false)),
    );
  };
  const search = () => {
    const query = get("search").value.toLowerCase().trim();
    const keys = fields.style[1].options.filter((key) =>
      `${key} ${nameOf(key)}`.toLowerCase().includes(query),
    );
    get("count").textContent = keys.length
      ? `${keys.length} de ${fields.style[1].options.length} temas`
      : "Sin resultados. Prueba otro nombre.";
    get("themes").replaceChildren(...keys.map((key) => themeButton(key, true)));
    get("themes").scrollTop = 0;
  };
  const draw = () => {
    fields = fieldsFor(kind, catalog);
    get("source").replaceChildren(...fields.source.map(inputFor));
    if (kind === "history") {
      const quick = node("div");
      quick.id = "presets";
      const [duration, date, other] = fields.period.map(inputFor);
      for (const n of ["7", "30", "90", "365"]) {
        const el = button(n + " d", values.days === n, () => {
          const input = duration.querySelector("input");
          input.value = n;
          input.dispatchEvent(new Event("input"));
        });
        el.value = n;
        quick.append(el);
      }
      const note = node("small");
      note.id = "periodNote";
      note.setAttribute("aria-live", "polite");
      const dates = node("div");
      dates.id = "dates";
      dates.append(duration, date);
      get("source").append(
        node(
          "small",
          "Compara commits, PR creados, revisiones de PR e incidencias creadas.",
        ),
        quick,
        dates,
        other,
        note,
      );
    }
    if (kind === "wakatime") {
      get("source").append(
        node("small", "Los tiempos y lenguajes deben ser públicos."),
      );
    }
    get("layouts").replaceChildren(
      ...cards[kind].layouts.map((key) => {
        const [label, d] = layouts[key];
        const el = button(label, key === values.layout, () => {
          if (key === values.layout) {
            return;
          }
          pressed(get("layouts"), el);
          setField("layout", key);
        });
        const design = svgElement("svg", {
          viewBox: "0 0 44 24",
          "aria-hidden": true,
        });
        design.append(svgElement("path", { d }));
        el.prepend(design);
        return el;
      }),
    );
    choices("font", fonts, get("fontPicker"));
    options();
    swatches();
    refresh();
  };
  const openKind = (next, nextValues) => {
    kind = next;
    values = nextValues;
    drafts.set(kind, values);
    pressed(get("types"), get("type-" + kind));
    draw();
  };
  for (const [key, { name, icon: symbol }] of Object.entries(cards)) {
    const el = button(name, key === kind, () => {
      const next = drafts.get(key) || defaults(key);
      if (
        ["stats", "pin", "top-langs", "history"].includes(key) &&
        !drafts.has(key)
      ) {
        next.username =
          drafts.get("stats")?.username ||
          drafts.get("top-langs")?.username ||
          drafts.get("pin")?.username ||
          drafts.get("history")?.username ||
          next.username;
      }
      openKind(key, next);
    });
    el.prepend(icon(symbol));
    el.id = "type-" + key;
    get("types").append(el);
  }
  window.onhashchange = () => {
    const restored = readLink(location.hash, catalog);
    openKind(restored.kind, restored.values);
  };
  get("settings").onsubmit = (e) => e.preventDefault();
  get("resetCard").onclick = () => openKind(kind, defaults(kind));
  get("retry").onclick = () => refresh();
  get("jump").onclick = () => get("preview").scrollIntoView();
  get("toCode").onclick = () => get("snippet").focus();
  get("browse").onclick = () => {
    get("search").value = "";
    search();
    get("picker").showModal();
  };
  get("search").oninput = search;
  get("light").onclick = () => {
    const light = get("light").getAttribute("aria-pressed") !== "true";
    get("light").setAttribute("aria-pressed", light);
    for (const stage of document.querySelectorAll(".stage")) {
      stage.classList.toggle("light", light);
    }
  };
  get("expandCard").onclick = () => {
    get("zoom").src = objectUrl;
    get("zoom").alt = current.label;
    get("large").showModal();
    get("zoom").parentElement.scrollLeft = 0;
    get("zoom").parentElement.scrollTop = 0;
  };
  for (const dialog of document.querySelectorAll("dialog")) {
    dialog.querySelector("button").onclick = () => dialog.close();
  }
  for (const el of document.querySelectorAll("[data-format]")) {
    el.onclick = () => {
      format = el.dataset.format;
      pressed(el.parentElement, el);
      snippet();
    };
  }
  const copy = async (key) => {
    const value = current[key];
    try {
      await navigator.clipboard.writeText(value);
      get("notice").textContent =
        key === "edit" ? "Enlace editable copiado." : "Código copiado.";
    } catch {
      get("snippet").value = value;
      get("snippet").select();
      get("notice").textContent =
        "Copia el texto seleccionado. Elige un formato para volver al código.";
    }
  };
  get("share").onclick = () => copy("edit");
  get("copyCode").onclick = () => copy(format);
  draw();
};

const load = async () => {
  try {
    const response = await fetch("/catalog.json");
    if (!response.ok) {
      throw new Error();
    }
    start(await response.json());
  } catch {
    status("error", "No se pudo iniciar el editor.");
    get("retry").onclick = load;
  }
};
load();
