// @ts-check

/**
 * Codifica una cadena como HTML.
 *
 * @see https://stackoverflow.com/a/48073476/10629172
 *
 * @param {string} str Cadena a codificar.
 * @returns {string} Cadena codificada.
 */
const encodeHTML = (str) => {
  return str
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/gu, "")
    .replace(/[\u00A0-\u9999<>&"']/gu, (i) => {
      return "&#" + i.charCodeAt(0) + ";";
    });
};

export { encodeHTML };
