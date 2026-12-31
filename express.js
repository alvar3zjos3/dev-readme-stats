import historyCard from "./api/history.js";
import statsCard from "./api/index.js";
import repoCard from "./api/pin.js";
import langCard from "./api/top-langs.js";
import wakatimeCard from "./api/wakatime.js";
import gistCard from "./api/gist.js";
import status from "./api/status/up.js";
import express from "express";
import config from "./vercel.json" with { type: "json" };
import { join } from "node:path";

const app = express();
app.disable("x-powered-by");
const router = express.Router();

router.get("/", statsCard);
router.get("/status/up", status);
router.get("/history", historyCard);
router.get("/pin", repoCard);
router.get("/top-langs", langCard);
router.get("/wakatime", wakatimeCard);
router.get("/gist", gistCard);

app.use("/api", router);
app.use(
  express.static(join(import.meta.dirname, "public"), {
    setHeaders(response) {
      for (const { key, value } of config.headers[0].headers) {
        response.setHeader(key, value);
      }
    },
  }),
);

export { app };

if (import.meta.main) {
  const port = Number(process.env.PORT || process.env.port || 9000);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error("PORT debe ser un puerto válido.");
  }
  app.listen(port, "0.0.0.0", () => {
    console.log(`Servidor ejecutándose en puerto ${port}`);
  });
}
