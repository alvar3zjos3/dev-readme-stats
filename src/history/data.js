// @ts-check
import { request } from "../common/http.js";
import { retryer } from "../common/retryer.js";
import { checkUserErrors } from "../common/error.js";
import { isoDay } from "./period.js";

/** @typedef {NonNullable<ReturnType<typeof import("./period.js").periods>>} Periods */
const query = `query History($login:String!,$peer:String!,$from:DateTime!,$to:DateTime!,$baseFrom:DateTime!,$baseTo:DateTime!){
  current:user(login:$login){ contributionsCollection(from:$from,to:$to){ ...Calendar } }
  reference:user(login:$peer){ contributionsCollection(from:$baseFrom,to:$baseTo){ ...Calendar } }
}
fragment Calendar on ContributionsCollection {
  contributionCalendar { totalContributions weeks { contributionDays {date contributionCount} } }
}`;

/**
 * Un día ausente no equivale a cero. Se descartan calendarios parciales.
 * @param {any} user Resultado de GitHub.
 * @param {Periods["current"]} range Fechas solicitadas.
 * @param {number} days Cantidad esperada.
 * @returns {{start:string,end:string,counts:number[],total:number,active:number,peak:number,peakDate:string}} Serie y resumen.
 */
export const series = (user, range, days) => {
  const calendar = user?.contributionsCollection?.contributionCalendar;
  if (!Array.isArray(calendar?.weeks)) {
    throw new Error("Falta el calendario");
  }
  const start = Date.parse(range.start);
  /** @type {number[]} */
  const counts = [];
  let total = 0;
  for (const week of calendar.weeks) {
    if (!Array.isArray(week?.contributionDays)) {
      throw new Error("Semana incompleta");
    }
    for (const entry of week.contributionDays) {
      const amount = entry?.contributionCount;
      if (
        !Number.isSafeInteger(amount) ||
        amount < 0 ||
        amount > 2147483647 ||
        entry.date !== isoDay(start + counts.length * 86400000)
      ) {
        throw new Error("Día inválido");
      }
      counts.push(amount);
      total += amount;
    }
  }
  if (counts.length !== days || total !== calendar.totalContributions) {
    throw new Error("Total incoherente");
  }
  const peak = Math.max(...counts);
  return {
    ...range,
    counts,
    total,
    active: counts.filter(Boolean).length,
    peak,
    peakDate: isoDay(start + counts.indexOf(peak) * 86400000),
  };
};

/**
 * @param {string} login Usuario principal.
 * @param {string} peer Usuario de referencia.
 * @param {Periods} periods Intervalos validados.
 * @returns {Promise<{login:string,peer:string,days:number,current:ReturnType<typeof series>,reference:ReturnType<typeof series>}>} Datos de ambas series.
 */
export const fetchHistory = async (
  login,
  peer,
  { current, reference, days },
) => {
  const variables = {
    login,
    peer,
    from: current.start + "T00:00:00Z",
    to: current.end + "T23:59:59Z",
    baseFrom: reference.start + "T00:00:00Z",
    baseTo: reference.end + "T23:59:59Z",
  };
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
  return {
    login,
    peer,
    days,
    current: series(data?.current, current, days),
    reference: series(data?.reference, reference, days),
  };
};
