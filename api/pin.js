// @ts-check
import { cardHandler } from "../src/common/card-handler.js";
import { loadCardData } from "../src/common/card-data.js";
import { renderRepoCard } from "../src/cards/repo.js";
import { fetchRepo } from "../src/fetchers/repo.js";

export default cardHandler("pin", async (req, options) => {
  const data = await loadCardData(
    req,
    fetchRepo,
    options.username ?? "",
    options.repo ?? "",
  );
  return renderRepoCard(data, options);
});
