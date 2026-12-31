// @ts-check

import { encodeHTML } from "./html.js";
import { flexLayout } from "./render.js";

const fonts = {
  sans: "Arial,Helvetica,sans-serif",
  serif: "Georgia,'Times New Roman',serif",
  mono: "'SFMono-Regular',Consolas,'Liberation Mono',monospace",
};

class Card {
  /**
   * Crea una nueva instancia de tarjeta.
   *
   * @param {object} args Argumentos de la tarjeta.
   * @param {keyof typeof fonts} [args.font] Familia tipográfica del catálogo local.
   * @param {number=} args.width Ancho de la tarjeta.
   * @param {number=} args.height Alto de la tarjeta.
   * @param {number=} args.border_radius Radio del borde de la tarjeta.
   * @param {string=} args.customTitle Título personalizado de la tarjeta.
   * @param {string=} args.defaultTitle Título predeterminado de la tarjeta.
   * @param {string=} args.titlePrefixIcon Icono de prefijo del título de la tarjeta.
   * @param {object} [args.colors={}] Argumentos de colores de la tarjeta.
   * @param {string=} args.colors.titleColor Color del título de la tarjeta.
   * @param {string=} args.colors.textColor Color del texto de la tarjeta.
   * @param {string=} args.colors.iconColor Color del icono de la tarjeta.
   * @param {string|string[]=} args.colors.bgColor Color de fondo de la tarjeta.
   * @param {string=} args.colors.borderColor Color del borde de la tarjeta.
   */
  constructor({
    font,
    width = 100,
    height = 100,
    border_radius = 4.5,
    colors = {},
    customTitle,
    defaultTitle = "",
    titlePrefixIcon,
  }) {
    this.width = width;
    this.height = height;

    this.hideBorder = false;
    this.hideTitle = false;

    const radius = Number(border_radius);
    this.border_radius = Number.isFinite(radius) && radius >= 0 ? radius : 4.5;

    // retorna colores basados en tema con sobrecargas adecuadas y predeterminados
    this.colors = colors;
    this.defaultTitle = encodeHTML(defaultTitle);
    this.title =
      customTitle === undefined ? this.defaultTitle : encodeHTML(customTitle);

    this.css = "";
    this.typography =
      font && Object.hasOwn(fonts, font)
        ? `text,tspan {font-family:${fonts[font]} !important}${font === "mono" ? "text {letter-spacing:-.03em}" : ""}`
        : "";

    this.paddingX = 25;
    this.paddingY = 35;
    this.titlePrefixIcon = titlePrefixIcon;
    this.animations = true;
    this.a11yDesc = "";
  }

  /**
   * @returns {void}
   */
  disableAnimations() {
    this.animations = false;
  }

  /**
   * @param {string} description Resumen de los datos visibles, en texto plano.
   * @returns {void}
   */
  setAccessibilityDescription(description) {
    this.a11yDesc = encodeHTML(description);
  }

  /**
   * @param {string} value El CSS a agregar a la tarjeta.
   * @returns {void}
   */
  setCSS(value) {
    this.css = value;
  }

  /**
   * @param {boolean} value Si se debe ocultar el borde o no.
   * @returns {void}
   */
  setHideBorder(value) {
    this.hideBorder = value;
  }

  /**
   * @param {boolean} value Si se debe ocultar el título o no.
   * @returns {void}
   */
  setHideTitle(value) {
    this.hideTitle = value;
    if (value) {
      this.height -= 30;
    }
  }

  /**
   * @param {string} text El título a establecer.
   * @returns {void}
   */
  setTitle(text) {
    this.title = encodeHTML(text);
  }

  /**
   * @returns {string} El título de la tarjeta renderizado.
   */
  renderTitle() {
    const titleText = `
      <text
        x="0"
        y="0"
        class="header"
        data-testid="header"
      >${this.title}</text>
    `;

    const prefixIcon = `
      <svg
        class="icon"
        x="0"
        y="-13"
        viewBox="0 0 16 16"
        version="1.1"
        width="16"
        height="16"
      >
        ${this.titlePrefixIcon}
      </svg>
    `;
    return `
      <g
        data-testid="card-title"
        transform="translate(${this.paddingX}, ${this.paddingY})"
      >
        ${flexLayout({
          items: [this.titlePrefixIcon ? prefixIcon : "", titleText],
          gap: 25,
        }).join("")}
      </g>
    `;
  }

  /**
   * @returns {string} El degradado de la tarjeta renderizado.
   */
  renderGradient() {
    if (typeof this.colors.bgColor !== "object") {
      return "";
    }

    const gradients = this.colors.bgColor.slice(1);
    return typeof this.colors.bgColor === "object"
      ? `
        <defs>
          <linearGradient
            id="gradient"
            gradientTransform="rotate(${this.colors.bgColor[0]})"
            gradientUnits="userSpaceOnUse"
          >
            ${gradients.map((grad, index) => {
              let offset = (index * 100) / (gradients.length - 1);
              return `<stop offset="${offset}%" stop-color="#${grad}" />`;
            })}
          </linearGradient>
        </defs>
        `
      : "";
  }

  /**
   * Obtiene animaciones css para una tarjeta.
   *
   * @returns {string} CSS de animación.
   */
  getAnimations = () => {
    return `
      @media (prefers-reduced-motion: reduce) {
        * { animation-duration: 0s !important; animation-delay: 0s !important; }
      }
      /* Animaciones */
      @keyframes scaleInAnimation {
        from {
          transform: translate(-5px, 5px) scale(0);
        }
        to {
          transform: translate(-5px, 5px) scale(1);
        }
      }
      @keyframes fadeInAnimation {
        from {
          opacity: 0;
        }
        to {
          opacity: 1;
        }
      }
    `;
  };

  /**
   * @param {string} body El cuerpo interno de la tarjeta.
   * @param {boolean} fullCanvas La composición administra el título y los márgenes.
   * @returns {string} La tarjeta renderizada.
   */
  render(body, fullCanvas = false) {
    return `
      <svg
        width="${this.width}"
        height="${this.height}"
        viewBox="0 0 ${this.width} ${this.height}"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-labelledby="titleId"${this.a11yDesc ? ' aria-describedby="descId"' : ""}
      >
        <title id="titleId">${this.title.trim() ? this.title : this.defaultTitle}</title>
        ${this.a11yDesc ? `<desc id="descId">${this.a11yDesc}</desc>` : ""}
        <style>${
          fullCanvas
            ? this.css
            : `
          .header {
            font: 600 18px 'Segoe UI', Ubuntu, Sans-Serif;
            fill: ${this.colors.titleColor};
            animation: fadeInAnimation 0.8s ease-in-out forwards;
          }
          @supports(-moz-appearance: auto) {
            /* El selector detecta Firefox */
            .header { font-size: 15.5px; }
          }
          ${this.css}

          ${process.env.NODE_ENV === "test" ? "" : this.getAnimations()}
          ${
            this.animations === false
              ? `* { animation-duration: 0s !important; animation-delay: 0s !important; }`
              : ""
          }
        `
        }${this.typography}</style>

        ${this.renderGradient()}

        <rect
          data-testid="card-bg"
          x="0.5"
          y="0.5"
          rx="${this.border_radius}"
          height="${fullCanvas ? this.height - 1 : "99%"}"
          stroke="${this.colors.borderColor}"
          width="${this.width - 1}"
          fill="${
            typeof this.colors.bgColor === "object"
              ? "url(#gradient)"
              : this.colors.bgColor
          }"
          stroke-opacity="${this.hideBorder ? 0 : 1}"
        />

        ${fullCanvas || this.hideTitle ? "" : this.renderTitle()}

        <g
          data-testid="main-card-body"
          transform="translate(0, ${
            fullCanvas ? 0 : this.hideTitle ? this.paddingX : this.paddingY + 20
          })"
        >
          ${body}
        </g>
      </svg>
    `;
  }
}

export { Card };
export default Card;
