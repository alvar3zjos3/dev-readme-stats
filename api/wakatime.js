// @ts-check
import { cardHandler } from "../src/common/card-handler.js";
import { loadCardData } from "../src/common/card-data.js";
import { renderWakatimeCard } from "../src/cards/wakatime.js";
import { fetchWakatimeStats } from "../src/fetchers/wakatime.js";

export default cardHandler("wakatime", async (req, options) => {
  const { username = "", api_domain } = options;
  const data = await loadCardData(req, fetchWakatimeStats, {
    username,
    api_domain,
  });
  return renderWakatimeCard(data, options);
});
