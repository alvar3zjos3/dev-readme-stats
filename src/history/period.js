// @ts-check
const day = 86400000;
export const userPattern = /^(?!.*--)[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i;
/** @param {number} time Instante en milisegundos UTC.
 * @returns {string} Fecha ISO.
 */
export const isoDay = (time) => new Date(time).toISOString().slice(0, 10);
/** @param {number} now Instante actual.
 * @returns {string} Último día completo.
 */
export const yesterday = (now = Date.now()) => isoDay(now - day);

/**
 * Ambos extremos son inclusivos. El periodo anterior tiene idéntica duración.
 * @param {{days?:number|string,end_date?:string,compare_user?:string}} options Intervalo solicitado.
 * @param {number} now Reloj de referencia.
 * @returns {null|{days:number,current:{start:string,end:string},reference:{start:string,end:string}}} Intervalos completos.
 */
export const periods = (
  { days = 30, end_date, compare_user },
  now = Date.now(),
) => {
  const count = Number(days);
  const end = end_date ?? yesterday(now);
  if (
    !/^\d{1,3}$/.test(String(days)) ||
    count < 1 ||
    count > 365 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(end)
  ) {
    return null;
  }
  const stamp = Date.parse(end);
  if (
    !Number.isFinite(stamp) ||
    isoDay(stamp) !== end ||
    end > yesterday(now)
  ) {
    return null;
  }
  const start = stamp - (count - 1) * day;
  const offset = compare_user ? 0 : count * day;
  if (start - offset < Date.UTC(2008, 0, 1)) {
    return null;
  }
  return {
    days: count,
    current: { start: isoDay(start), end },
    reference: { start: isoDay(start - offset), end: isoDay(stamp - offset) },
  };
};
