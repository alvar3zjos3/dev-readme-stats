// @ts-check
import { request } from "../common/http.js";
import { retryer } from "../common/retryer.js";
import { checkUserErrors } from "../common/error.js";
import { isoDay } from "./period.js";

/** @typedef {NonNullable<ReturnType<typeof import("./period.js").periods>>} Periods */
export const metrics = /** @type {const} */ ([
  "commits",
  "prs",
  "reviews",
  "issues",
]);
/** @typedef {Record<typeof metrics[number],number>} Counts */
const fields = `fragment Work on ContributionsCollection {
 commits:totalCommitContributions
 prs:totalPullRequestContributions
 reviews:totalPullRequestReviewContributions
 issues:totalIssueContributions
}`;

/**
 * @param {unknown} row Datos de un intervalo.
 * @returns {Counts} Cuatro contadores completos, sin sumar categorías distintas.
 */
export const counts = (row) => {
  const result = /** @type {Counts} */ (row);
  for (const key of metrics) {
    const value = result?.[key];
    if (!Number.isSafeInteger(value) || value < 0 || value > 2147483647) {
      throw new Error("Informe incompleto");
    }
  }
  return result;
};

/**
 * Divide el periodo en un máximo de ocho tramos contiguos sin omitir días.
 * @param {string} start Fecha inicial.
 * @param {number} days Duración inclusiva.
 * @returns {{from:string,to:string,length:number}[]} Tramos UTC.
 */
export const segments = (start, days) => {
  const n = Math.min(8, days);
  const date =
    /** @param {number} index Desplazamiento.
     * @returns {string} Fecha. */ (index) =>
      isoDay(Date.parse(start) + index * 86400000);
  return Array.from({ length: n }, (_, i) => {
    const low = Math.floor((i * days) / n),
      high = Math.floor(((i + 1) * days) / n);
    return {
      from: date(low) + "T00:00:00Z",
      to: date(high - 1) + "T23:59:59Z",
      length: high - low,
    };
  });
};

/**
 * @param {string} login Usuario principal.
 * @param {string} peer Usuario de referencia.
 * @param {Periods} periods Intervalos validados.
 * @returns {Promise<Periods & {login:string,peer:string,primary:Counts,baseline:Counts,trend:Counts[]}>} Informe de desarrollo.
 */
export const fetchHistory = async (login, peer, periods) => {
  const { current, reference, days } = periods;
  const parts = segments(current.start, days);
  const variables = {
    login,
    peer,
    from: parts[0].from,
    to: parts[parts.length - 1].to,
    baseFrom: reference.start + "T00:00:00Z",
    baseTo: reference.end + "T23:59:59Z",
  };
  // Las fechas de los tramos se construyen exclusivamente con Date.toISOString.
  const slices =
    parts.length === 1
      ? ""
      : parts
          .map(
            ({ from, to }, i) =>
              `p${i}:contributionsCollection(from:"${from}",to:"${to}"){...Work}`,
          )
          .join("\n");
  const query = `query History($login:String!,$peer:String!,$from:DateTime!,$to:DateTime!,$baseFrom:DateTime!,$baseTo:DateTime!){
   current:user(login:$login){ totals:contributionsCollection(from:$from,to:$to){...Work} ${slices} }
   reference:user(login:$peer){ totals:contributionsCollection(from:$baseFrom,to:$baseTo){...Work} }
 } ${fields}`;
  const response = await retryer(
    (params, token) =>
      request(
        { query, variables: params },
        { Authorization: `token ${token}` },
      ),
    variables,
  );
  checkUserErrors(response.data.errors);
  const data = response.data.data;
  const primary = counts(data?.current?.totals),
    baseline = counts(data?.reference?.totals);
  const trend = parts.map(({ length }, i) => {
    const part = parts.length === 1 ? primary : counts(data.current["p" + i]);
    return {
      commits: part.commits / length,
      prs: part.prs / length,
      reviews: part.reviews / length,
      issues: part.issues / length,
    };
  });
  return { ...periods, login, peer, primary, baseline, trend };
};
