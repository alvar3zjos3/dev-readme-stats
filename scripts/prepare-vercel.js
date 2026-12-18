// El despliegue mantiene un presupuesto de 15 segundos para consultas y reintentos.
import fs from "node:fs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const file = "vercel.json";
const stat = fs.lstatSync(file);
assert(stat.isFile() && stat.nlink === 1);
const config = JSON.parse(fs.readFileSync(file, "utf8"));
const route = config.functions["api/*.js"];
const deploymentTimeout = 15;
assert(
  [10, deploymentTimeout].includes(route.maxDuration),
  "Revisar el límite de tiempo de Vercel",
);
if (route.maxDuration !== deploymentTimeout) {
  route.maxDuration = deploymentTimeout;
  const tmp = `${file}.${randomUUID()}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify(config, null, 2) + "\n", {
      flag: "wx",
    });
    fs.renameSync(tmp, file);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}
