import axios from "axios";
import fs from "node:fs";
import { load } from "js-yaml";
import { randomUUID } from "node:crypto";

const file = new URL("../src/common/languageColors.json", import.meta.url);
const { data } = await axios.get(
  "https://raw.githubusercontent.com/github-linguist/linguist/main/lib/linguist/languages.yml",
  {
    timeout: 10000,
    maxContentLength: 2 * 1024 * 1024,
    maxRedirects: 0,
    responseType: "text",
  },
);
const languages = load(data);
if (!languages || typeof languages !== "object" || Array.isArray(languages)) {
  throw new Error("Catálogo no válido");
}
const colors = Object.create(null);
for (const [name, lang] of Object.entries(languages)) {
  if (lang?.color == null) {
    continue;
  }
  if (typeof lang.color !== "string" || !/^#[a-f\d]{6}$/i.test(lang.color)) {
    throw new Error("Color no válido");
  }
  colors[name] = lang.color;
}
const previous = JSON.parse(fs.readFileSync(file, "utf8"));
if (Object.keys(colors).length < Object.keys(previous).length * 0.9) {
  throw new Error("Catálogo incompleto. Revisar la respuesta de Linguist.");
}
const tmp = new URL(`.languages-${randomUUID()}.tmp`, file);
try {
  fs.writeFileSync(tmp, JSON.stringify(colors, null, 4), { flag: "wx" });
  fs.renameSync(tmp, file);
} finally {
  fs.rmSync(tmp, { force: true });
}
