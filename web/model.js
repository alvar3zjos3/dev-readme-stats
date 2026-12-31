import { periods, userPattern, yesterday } from "../src/history/period.js";
export const cards = {
  stats: {
    name: "Estadísticas",
    icon: "chart",
    layouts: ["panel", "portada", "normal"],
  },
  history: {
    name: "Informe",
    icon: "trend",
    layouts: ["tendencia", "barras"],
  },
  "top-langs": {
    name: "Lenguajes",
    icon: "code",
    layouts: ["atlas", "compact", "normal", "pie", "donut", "donut-vertical"],
  },
  pin: { name: "Repositorio", icon: "repo", layouts: ["ficha", "normal"] },
  gist: { name: "Gist", icon: "file", layouts: ["editor", "normal"] },
  wakatime: {
    name: "WakaTime",
    icon: "clock",
    layouts: ["ciclos", "compact", "normal"],
  },
};

const basic = {
  stars: "Estrellas",
  commits: "Commits",
  prs: "Pull requests",
  issues: "Issues",
  contribs: "Repositorios con aportes",
};
const extra = {
  followers: "Seguidores",
  repositories: "Repositorios",
  reviews: "Revisiones",
  prs_merged: "PR fusionados",
  prs_merged_percentage: "Porcentaje de fusión",
  discussions_started: "Debates iniciados",
  discussions_answered: "Debates respondidos",
};
export const metricLabels = {
  stars: basic.stars,
  commits: basic.commits,
  prs: basic.prs,
  prs_merged: extra.prs_merged,
  prs_merged_percentage: extra.prs_merged_percentage,
  reviews: extra.reviews,
  issues: basic.issues,
  discussions_started: extra.discussions_started,
  discussions_answered: extra.discussions_answered,
  contribs: basic.contribs,
  followers: extra.followers,
  repositories: extra.repositories,
};
export const fonts = {
  "": "Original",
  sans: "Sans",
  serif: "Serif",
  mono: "Mono",
};
export const iconStyles = { "": "Original", line: "Línea", badge: "Insignia" };
const github = {
  name: "username",
  label: "Usuario de GitHub",
  value: "alvar3zjos3",
  pattern: userPattern,
};
const repositoryName = /^(?!\.{1,2}$)[a-z\d_.-]{1,100}$/i;
const sources = {
  stats: [github],
  history: [github],
  "top-langs": [github],
  pin: [
    github,
    {
      name: "repo",
      label: "Repositorio",
      value: "dev-readme-stats",
      pattern: repositoryName,
    },
  ],
  gist: [
    {
      name: "id",
      label: "ID del gist público",
      value: "372cef55fd897b31909fdeb3a7262758",
      pattern: /^[a-f\d]{5,64}$/i,
    },
  ],
  wakatime: [
    {
      name: "username",
      label: "Usuario de WakaTime",
      value: "alvar3zjos3",
      pattern: repositoryName,
    },
  ],
};

const flag = (name, label, value = "true") => ({
  name,
  label,
  type: "checkbox",
  value,
});
const select = (name, label, options) => ({
  name,
  label,
  type: "select",
  options,
});
const number = (name, label, min, max) => ({
  name,
  label,
  type: "number",
  min,
  max,
});
const text = (name, label, placeholder, limit = 120) => ({
  name,
  label,
  placeholder,
  limit,
  type: "text",
});

const filters = [
  text("include_repo", "Incluir solo estos repositorios", "app, web"),
  text("exclude_repo", "Excluir repositorios", "pruebas, ejemplos"),
  number("min_stars", "Mínimo de estrellas", 0, 2147483647),
  flag("exclude_archived", "Excluir archivados"),
];
const languages = [
  number("langs_count", "Número de lenguajes", 1, 20),
  text("hide", "Ocultar lenguajes", "HTML, CSS"),
  flag("hide_progress", "Ocultar progreso"),
];
const owner = flag("show_owner", "Mostrar propietario");
const contents = {
  history: [],
  stats: [
    select("rank_icon", "Indicador de rango", {
      "": "Letra",
      github: "GitHub",
      percentile: "Percentil",
    }),
    select("number_format", "Cifras", { "": "Abreviadas", long: "Completas" }),
    number(
      "commits_year",
      "Año de los commits",
      1970,
      new Date().getUTCFullYear(),
    ),
    flag("include_all_commits", "Contar todos los años"),
    flag("hide_rank", "Ocultar rango"),
    flag("show_icons", "Ocultar iconos", "false"),
  ],
  "top-langs": [
    ...languages,
    select("stats_format", "Medida", { "": "Porcentajes", bytes: "Bytes" }),
  ],
  pin: [
    owner,
    number("description_lines_count", "Líneas de descripción", 1, 3),
  ],
  gist: [owner],
  wakatime: [
    ...languages,
    select("display_format", "Medida", { "": "Tiempo", percent: "Porcentaje" }),
  ],
};
export const palette = {
  bg_color: "Fondo",
  title_color: "Título",
  text_color: "Texto",
  icon_color: "Iconos",
  ring_color: "Rango",
  border_color: "Borde",
};

export const fieldsFor = (kind, catalog) => {
  const title = ["stats", "top-langs", "wakatime"].includes(kind);
  const groups = {
    source: sources[kind],
    style: [
      { name: "layout", options: cards[kind].layouts },
      { name: "theme", options: Object.keys(catalog.themes) },
      { name: "font", options: fonts },
      ...(kind === "stats"
        ? [
            { name: "icon_style", options: iconStyles },
            { name: "columns", options: ["1", "2", "3"] },
            { name: "order", type: "order" },
          ]
        : []),
    ],
    content: [
      ...(title
        ? [
            text(
              "custom_title",
              "Título personalizado",
              "Título automático",
              80,
            ),
            flag("hide_title", "Ocultar título"),
          ]
        : []),
      ...contents[kind],
    ],
    appearance: [
      select(
        "locale",
        "Idioma de la tarjeta",
        kind === "history" ? ["es", "en"] : catalog.locales,
      ),
      ...(title
        ? [number("card_width", "Ancho solicitado (px)", 250, 1200)]
        : []),
      number("border_radius", "Radio del borde (px)", 0, 100),
      flag("hide_border", "Ocultar borde"),
      flag("disable_animations", "Desactivar animaciones"),
    ],
    colors: Object.entries(palette)
      .filter(
        ([name]) =>
          !(
            (name === "icon_color" &&
              ["top-langs", "history"].includes(kind)) ||
            (name === "ring_color" && kind !== "stats")
          ),
      )
      .map(([name, label]) => ({ name, label, type: "color" })),
  };
  if (kind === "history") {
    groups.period = [
      number("days", "Duración en días", 1, 365),
      {
        name: "end_date",
        type: "date",
        label: "Fecha final (opcional)",
        max: yesterday(),
      },
      {
        name: "compare_user",
        label: "Comparar con otra cuenta (opcional)",
        placeholder: "Otra cuenta autorizada",
        limit: 39,
      },
    ];
  }
  if (kind === "stats") {
    groups.metrics = [
      { name: "hide", items: basic },
      { name: "show", items: extra },
    ];
  }
  if (kind === "stats" || kind === "top-langs") {
    groups.filters =
      kind === "stats"
        ? [...filters, flag("exclude_forks", "Excluir bifurcaciones")]
        : filters;
  }
  return groups;
};

export const defaults = (kind) => ({
  ...Object.fromEntries(sources[kind].map(({ name, value }) => [name, value])),
  layout: cards[kind].layouts[0],
  theme: "github_dark",
  ...(kind === "history" ? { days: "30" } : {}),
  ...(kind === "stats" ? { show: "followers" } : {}),
});

// La lista de campos también limita lo que puede restaurar un enlace compartido.
export const readLink = (hash, catalog) => {
  const params = new URLSearchParams(hash.slice(1));
  const kind = params.get("card");
  if (!Object.hasOwn(cards, kind)) {
    return { kind: "stats", values: defaults("stats") };
  }
  const values = defaults(kind);
  delete values.show;
  for (const field of Object.values(fieldsFor(kind, catalog)).flat()) {
    const { name, options, items, type } = field;
    const value = params.get(name);
    if (!value || value.length > 240 || /[\u0000-\u001f]/u.test(value)) {
      continue;
    }
    if (
      options &&
      !(Array.isArray(options) ? options : Object.keys(options)).includes(value)
    ) {
      continue;
    }
    if (type === "checkbox" && value !== field.value) {
      continue;
    }
    if (type === "color" && !/^[\da-f]{6}$/i.test(value)) {
      continue;
    }
    if (name === "columns" && values.layout !== "panel") {
      continue;
    }
    if (name === "order") {
      const ids = value.split(",");
      if (
        ids.every((id) => Object.hasOwn(metricLabels, id)) &&
        new Set(ids).size === ids.length
      ) {
        values.order = value;
      }
      continue;
    }
    values[name] = items
      ? Object.keys(items)
          .filter((key) => value.split(",").includes(key))
          .join(",")
      : value;
  }
  return { kind, values };
};

export const validation = (fields, values) => {
  for (const { name, label, pattern, min, max, limit } of Object.values(
    fields,
  ).flat()) {
    const value = values[name];
    if (pattern && !pattern.test(value || "")) {
      return `Revisa el campo «${label}».`;
    }
    if (!value) {
      continue;
    }
    if (
      min !== undefined &&
      (!/^\d+$/.test(value) || +value < min || +value > max)
    ) {
      return `${label} debe ser un entero entre ${min} y ${max}.`;
    }
    if (value.length > limit) {
      return `${label} admite hasta ${limit} caracteres.`;
    }
    if (
      ["include_repo", "exclude_repo"].includes(name) &&
      value.split(",").some((repo) => !repositoryName.test(repo.trim()))
    ) {
      return "Usa nombres de repositorios separados por comas, sin el propietario.";
    }
  }
  if (fields.period) {
    if (
      values.compare_user &&
      (!userPattern.test(values.compare_user) ||
        values.compare_user.toLowerCase() === values.username.toLowerCase())
    ) {
      return "Elige otra cuenta de GitHub o deja la comparación en blanco.";
    }
    if (!periods({ ...values, end_date: values.end_date || undefined })) {
      return "Elige entre 1 y 365 días completos a partir de 2008 y hasta ayer en UTC.";
    }
  }
  if (values.include_all_commits && values.commits_year) {
    return "Elige un año o cuenta todos los años.";
  }
  if (
    fields.metrics &&
    values.hide_rank &&
    !values.show &&
    values.hide?.split(",").length === Object.keys(basic).length
  ) {
    return "Selecciona al menos una métrica o muestra el rango.";
  }
  return "";
};

export const links = (kind, values, origin, version) => {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(values)) {
    if (value && !(name === "locale" && value === "es")) {
      params.set(name, value);
    }
  }
  const route = kind === "stats" ? "/api" : `/api/${kind}`;
  const edit = `${origin}/#card=${kind}&${params}`;
  // La versión distingue formatos de SVG en la caché HTTP. No es un ajuste editable.
  if (kind === "history" && version) {
    params.set("v", version);
  }
  const path = `${route}?${params}`;
  const url = origin + path;
  const label =
    `${cards[kind].name} de ${values.username || values.id}` +
    (kind === "history"
      ? ` · ${values.days} d${values.compare_user ? " frente a " + values.compare_user : ""}`
      : "");
  return {
    path,
    url,
    label,
    markdown: `![${label}](${url})`,
    html: `<img src="${url.replaceAll("&", "&amp;")}" alt="${label}" />`,
    edit,
  };
};
