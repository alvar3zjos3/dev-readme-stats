// @ts-check
import { cardHandler } from "../src/common/card-handler.js";
import { loadCardData } from "../src/common/card-data.js";
import { periods } from "../src/history/period.js";
import { renderHistory } from "../src/history/card.js";
import { fetchHistory } from "../src/history/data.js";
import { MissingParamError } from "../src/common/error.js";

export default cardHandler("history", async (req, options) => {
  const { username, compare_user } = options;
  if (!username) {
    throw new MissingParamError(["username"]);
  }
  const ranges = periods(options);
  if (!ranges) {
    throw new Error("Periodo inválido");
  }
  const data = await loadCardData(
    req,
    fetchHistory,
    username,
    compare_user ?? username,
    ranges,
  );
  return renderHistory(data, options);
});
