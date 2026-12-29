// @ts-check
import { cardHandler } from "../src/common/card-handler.js";
import { loadCardData } from "../src/common/card-data.js";
import { renderStatsCard } from "../src/cards/stats.js";
import { fetchStats } from "../src/fetchers/stats.js";

export default cardHandler("stats", async (req, options) => {
  const {
    username = "",
    show = [],
    exclude_repo = [],
    include_all_commits,
    commits_year,
  } = options;
  const data = await loadCardData(
    req,
    fetchStats,
    username,
    include_all_commits,
    exclude_repo,
    show.includes("prs_merged") || show.includes("prs_merged_percentage"),
    show.includes("discussions_started"),
    show.includes("discussions_answered"),
    commits_year,
  );
  return renderStatsCard(data, options);
});
