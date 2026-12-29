// @ts-check
import { cardHandler } from "../src/common/card-handler.js";
import { loadCardData } from "../src/common/card-data.js";
import { renderTopLanguages } from "../src/cards/top-languages.js";
import { fetchTopLanguages } from "../src/fetchers/top-languages.js";

export default cardHandler("top-langs", async (req, options) => {
  const {
    username = "",
    exclude_repo = [],
    size_weight,
    count_weight,
  } = options;
  const data = await loadCardData(
    req,
    fetchTopLanguages,
    username,
    exclude_repo,
    size_weight,
    count_weight,
    {
      include_repo: options.include_repo,
      exclude_archived: options.exclude_archived,
      min_stars: options.min_stars,
    },
  );
  return renderTopLanguages(data, options);
});
