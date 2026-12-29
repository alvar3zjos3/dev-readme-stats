// @ts-check
import { cardHandler } from "../src/common/card-handler.js";
import { loadCardData } from "../src/common/card-data.js";
import { renderGistCard } from "../src/cards/gist.js";
import { fetchGist } from "../src/fetchers/gist.js";

export default cardHandler("gist", async (req, options) => {
  const data = await loadCardData(req, fetchGist, options.id ?? "");
  return renderGistCard(data, options);
});
