// Los estilos guardados contienen solo colores, tipografía y tema de base.
const storageKey = "dev-readme-stats.styles.v1";
const channels = (hex) =>
  [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (hex) => {
  const [red, green, blue] = channels(hex).map((byte) => {
    const n = byte / 255;
    return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};
export const contrast = (a, b) => {
  const x = luminance(a) + 0.05,
    y = luminance(b) + 0.05;
  return Math.max(x, y) / Math.min(x, y);
};
const mix = (a, b, t) => {
  const to = channels(b);
  return channels(a)
    .map((value, i) =>
      Math.round(value * (1 - t) + to[i] * t)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
};
export const generate = (accent, light) => {
  const paper = light ? "ffffff" : "09090b",
    ink = light ? "111113" : "ffffff";
  const bg_color = mix(paper, accent, light ? 0.04 : 0.08);
  let title_color = accent;
  for (let i = 1; contrast(title_color, bg_color) < 4.5; i++) {
    title_color = mix(accent, ink, i / 20);
  }
  return {
    bg_color,
    title_color,
    text_color: mix(ink, bg_color, 0.12),
    icon_color: title_color,
    ring_color: title_color,
    border_color: mix(bg_color, title_color, 0.33),
  };
};

const validName = (name) =>
  typeof name === "string" &&
  name.length > 0 &&
  name.length <= 32 &&
  name === name.trim() &&
  !/[\u0000-\u001f]/u.test(name);
export const readStyles = (themes, keys) => {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (!Array.isArray(saved)) {
      return [];
    }
    return saved
      .filter(
        (item) =>
          item &&
          validName(item.name) &&
          typeof item.theme === "string" &&
          Object.hasOwn(themes, item.theme) &&
          ["", "sans", "serif", "mono"].includes(item.font) &&
          Object.keys(item).every(
            (k) =>
              ["name", "theme", "font"].includes(k) ||
              (keys.includes(k) &&
                typeof item[k] === "string" &&
                /^[a-f0-9]{6}$/i.test(item[k])),
          ),
      )
      .slice(0, 12);
  } catch {
    return [];
  }
};

export const storeStyles = (styles) => {
  try {
    localStorage.setItem(storageKey, JSON.stringify(styles));
    return true;
  } catch {
    return false;
  }
};
export const saveStyle = (styles, name, values, keys) => {
  if (!validName(name)) {
    return "Escribe un nombre de hasta 32 caracteres.";
  }
  if (styles.some((style) => style.name.toLowerCase() === name.toLowerCase())) {
    return "Ya tienes un tema con ese nombre.";
  }
  if (styles.length >= 12) {
    return "Elimina un tema antes de guardar otro.";
  }
  const style = { name, theme: values.theme, font: values.font || "" };
  for (const key of keys) {
    if (values[key]) {
      style[key] = values[key];
    }
  }
  return [...styles, style];
};
