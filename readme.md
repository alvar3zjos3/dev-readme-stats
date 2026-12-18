# Dev Readme Stats

[![Pruebas](https://github.com/alvar3zjos3/dev-readme-stats/actions/workflows/test.yml/badge.svg)](https://github.com/alvar3zjos3/dev-readme-stats/actions/workflows/test.yml)
[![Licencia MIT](https://img.shields.io/github/license/alvar3zjos3/dev-readme-stats)](LICENSE)

Muestra estadísticas de GitHub y WakaTime en tu perfil. Puedes usar imágenes estáticas revisadas en Git o pedir una tarjeta a la API. Los datos de los ejemplos guardados corresponden a actualizaciones históricas. Las tarjetas de estadísticas restauradas proceden del [25 de junio de 2026](https://github.com/alvar3zjos3/dev-readme-stats/commit/3ef89f16fb729235f5ee55a8272fc815f706e60c).

| Estadísticas | Lenguajes |
| --- | --- |
| ![Estadísticas de GitHub](./profile/themes/default/stats.svg) | ![Lenguajes principales](./profile/themes/default/top-langs.svg) |
| ![Repositorio del proyecto](./profile/themes/default/pin.svg) | ![Actividad en WakaTime](./profile/themes/default/wakatime.svg) |

[Inicio rápido](#inicio-rápido) · [GitHub Actions](#github-actions) · [Opciones](#opciones) · [Temas](#temas) · [Despliegue](#despliegue) · [Contribuir](CONTRIBUTING.md)

## Inicio rápido

Pega esta línea en tu README y sustituye el usuario por el tuyo. La instancia pública depende de las cuotas de GitHub y de la caché del servicio de imágenes de GitHub.

```md
![Mi actividad](https://dev-readme-stats.vercel.app/api?username=alvar3zjos3&theme=radical&locale=es)
```

| Tarjeta | Ejemplo de consulta | Datos |
| --- | --- | --- |
| `stats` | [Estadísticas](https://dev-readme-stats.vercel.app/api?username=alvar3zjos3&show=reviews,prs_merged) | Contribuciones, PR, incidencias, estrellas y rango calculado |
| `top-langs` | [Lenguajes](https://dev-readme-stats.vercel.app/api/top-langs?username=alvar3zjos3&layout=compact) | Lenguajes de repositorios propios que no son forks |
| `pin` | [Repositorio](https://dev-readme-stats.vercel.app/api/pin?username=alvar3zjos3&repo=dev-readme-stats&show_owner=true) | Repositorio público de una persona u organización |
| `gist` | [Gist](https://dev-readme-stats.vercel.app/api/gist?id=372cef55fd897b31909fdeb3a7262758) | Gist público identificado por su ID hexadecimal |
| `wakatime` | [Tiempo de programación](https://dev-readme-stats.vercel.app/api/wakatime?username=alvar3zjos3&display_format=time) | Estadísticas del perfil público de WakaTime |

## GitHub Actions

Para generar una sola tarjeta en otro repositorio, consulta el [ejemplo mínimo de la Action](https://github.com/alvar3zjos3/dev-readme-stats-action/blob/a2c4f61e15e2de48ab23bf95659b1b97c31da656/README.md). Debes guardar el SVG como archivo o artefacto antes de enlazarlo. Si eliges `path: profile/stats.svg` y lo incorporas a tu rama, enlaza el archivo `./profile/stats.svg` desde el README de tu perfil.

### Cómo se actualiza esta galería

[Generar todas las tarjetas y temas](.github/workflows/update-stats.yml) se ejecuta los lunes a las 05:23 UTC en este repositorio y admite ejecución manual desde la rama predeterminada. El horario es el programado, GitHub puede retrasar la ejecución. En los forks la programación está deshabilitada. Los PR que cambian el flujo, el catálogo o los validadores ejecutan la generación y la verificación de solo lectura sin usar el secreto del perfil ni abrir otro PR.

1. Cuatro trabajos con `contents: read` invocan la Action fijada por SHA. `card` vale `stats`, `top-langs`, `pin` o `wakatime`. El usuario predeterminado es el propietario del repositorio. El pin utiliza `repo=dev-readme-stats&show_owner=true`. WakaTime requiere el mismo nombre de usuario y las métricas públicas.
2. Con `all_themes: "true"` cada trabajo comparte una lectura entre los temas del motor. El output `path` apunta a `profile/themes`. Solo `stats` puede usar el secreto opcional `STATS_TOKEN` si el token del trabajo carece de acceso a las contribuciones. WakaTime no recibe credenciales de GitHub.
3. Tras los cuatro éxitos, `verify` descarga los artefactos en un directorio temporal. [El validador](scripts/stage-cards.js) comprueba los 276 temas y los 1.104 SVG antes de sustituir archivos. Solo `create_pr` recibe el artefacto validado para su publicación y dispone de `contents: write` y `pull-requests: write`. El PR se limita a `profile/themes/*/*.svg`.
4. Si el catálogo está incompleto o una tarjeta contiene un error, la publicación se detiene. Cada sustitución es atómica por archivo. Un fallo de disco durante los cambios de nombre invalida el trabajo y se descarta el espacio temporal. El proceso no edita este README.

Una respuesta HTTP 200 puede ser una tarjeta de error. Al consumir la API directamente, comprueba el marcador `data-card-error` además del estado HTTP. La Action verifica el XML, las referencias externas y el cuerpo de la tarjeta.

## Opciones

En la API, codifica cada valor con `URLSearchParams`. Para la Action, pasa una query string o un objeto JSON serializado en `options`. En las listas usa comas. La Action rechaza claves desconocidas. La API admite parámetros extra simples y rechaza valores múltiples ambiguos.

Todas las tarjetas admiten `theme`, `locale`, `title_color`, `text_color`, `bg_color`, `border_color`, `border_radius`, `hide_border` y `cache_seconds`. Usa `true` o `false` en las opciones booleanas. Los colores son hexadecimales sin `#`. Un degradado de fondo se expresa como `bg_color=30,151515,30385a`. `icon_color` se aplica a estadísticas, repositorios, gists y WakaTime.

### Estadísticas y rango

- `username` identifica al usuario. `show_icons` y `text_bold` están activados de forma predeterminada. `hide_title`, `custom_title`, `card_width`, `line_height` y `disable_animations` controlan la presentación.
- `hide` permite omitir `stars`, `commits`, `prs`, `issues` y `contribs`. `show` añade `reviews`, `discussions_started`, `discussions_answered`, `prs_merged` y `prs_merged_percentage`.
- Los commits se calculan sobre los últimos doce meses. `commits_year=2024` delimita el año UTC. `include_all_commits=true` usa la búsqueda REST de GitHub y descarta recuentos incompletos. Estas dos opciones son incompatibles. El año solo afecta a los commits.
- `exclude_repo` omite repositorios del total de estrellas. La primera consulta incluye hasta 100 repositorios propios ordenados por estrellas. Consulta `FETCH_MULTI_PAGE_STARS` para ampliar el recuento.
- `number_format` admite `short` y `long`. `number_precision` regula los decimales. `hide_rank` oculta el rango, `rank_icon` admite `default`, `github` o `percentile` y `ring_color` cambia el color del anillo.
- El [cálculo del rango](src/calculateRank.js) pondera commits, PR, incidencias, revisiones, estrellas y seguidores. Sus niveles de S a C se basan en una estimación estadística interna.

### Lenguajes principales

La consulta toma hasta 100 repositorios propios sin forks y los diez lenguajes con más bytes de cada repositorio. La clasificación usa `bytes ^ size_weight × repositorios ^ count_weight`. Los pesos iniciales son 1 y 0. La métrica describe código detectado por Linguist y no mide experiencia.

Admite `username`, `exclude_repo`, `hide`, `langs_count` (hasta 20 visibles), `hide_progress`, `hide_title`, `custom_title`, `card_width` y `disable_animations`. Elige `layout` entre `normal`, `compact`, `donut`, `donut-vertical` y `pie`. Para `stats_format` usa `percentages` o `bytes`.

### Repositorios y gists

Para un repositorio público indica `username` y `repo`. `description_lines_count` ajusta la descripción a un máximo de tres líneas. Para un gist usa `id`. Ambos admiten `show_owner`. El motor descarta resultados sin confirmación de visibilidad pública.

### WakaTime

Usa `username` y activa el acceso público a los lenguajes y tiempos en tu perfil. `api_domain` solo admite `wakatime.com` y `wakapi.dev`. `layout` acepta `normal` o `compact`. Elige `time` o `percent` en `display_format`. Puedes ajustar `hide`, `langs_count`, `hide_progress`, `hide_title`, `custom_title`, `line_height`, `card_width` y `disable_animations`.

## Temas

Consulta la [galería de los 276 temas](themes/README.md). La galería usa archivos locales revisados y se genera desde [el catálogo](themes/index.js). La API de WakaTime usa `dark` como reserva. Para un perfil adaptable se pueden combinar dos temas.

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./profile/themes/default/stats.svg">
  <img alt="Estadísticas de GitHub" src="./profile/themes/white/stats.svg">
</picture>
```

## Idiomas disponibles

El idioma predeterminado es `es`. Los códigos de [traducción](src/translations.js) disponibles son

`en, ar, az, bg, bn, ca, cn, zh-tw, cs, de, sw, ur, es, fa, fi, fr, hi, sa, hu, it, ja, kr, nl, pt-pt, pt-br, np, el, ro, ru, uk-ua, id, ml, my, ta, sk, tr, pl, uz, vi, se, he, fil, th, sr, sr-latn, no`.

## Despliegue

Para iniciar Express en Node.js 26 con un token configurado en el entorno o en un archivo `.env` local excluido de Git, ejecuta

```bash
npm ci --omit=dev --ignore-scripts
node express.js
```

El servidor expone las cinco rutas de tarjetas en `http://localhost:9000/api` y sus subrutas. Puedes cambiar el puerto con `PORT`. Para Vercel importa el proyecto, configura las variables en el gestor de secretos y vuelve a desplegar tras modificarlas. [La preparación de despliegue](.github/workflows/deploy-prep.yml) ajusta el límite de las funciones de 10 a 15 segundos en la rama `vercel` del proyecto original.

| Variable | Efecto |
| --- | --- |
| `PAT_1`, `PAT_2` y siguientes | Credenciales de lectura para GitHub. Se deduplican y se rotan ante credenciales inválidas o una cuota primaria agotada. Los límites secundarios con `Retry-After` no se eluden. |
| `WHITELIST` y `GIST_WHITELIST` | Listas separadas por comas para restringir nombres de usuario e IDs de gist respectivamente. |
| `EXCLUDE_REPO` | Nombres de repositorios excluidos de las estrellas y lenguajes. |
| `FETCH_MULTI_PAGE_STARS` | Con `true` solicita más páginas hasta agotar repositorios, encontrar cero estrellas o alcanzar el límite de seguridad de 100 páginas. La paginación incompleta se rechaza. |
| `CACHE_SECONDS` | Sobrescribe el TTL de respuestas correctas. `0` desactiva la caché. `NODE_ENV=development` también la desactiva. |

La [política de caché](src/common/cache.js) fija por defecto un día para estadísticas y WakaTime, seis días para lenguajes, diez para repositorios y dos para gists. `cache_seconds` se limita al intervalo de cada tarjeta. En Vercel, `/api/status/up?type=json` informa de la disponibilidad agregada y `type=shields` sirve para insignias. Se retiró `/api/status/pat-info` para preservar la privacidad de las credenciales.

Usa los permisos mínimos y revisa qué métricas pueden hacerse públicas, especialmente si una credencial lee repositorios privados. Consulta [Seguridad](SECURITY.md), [Contribución](CONTRIBUTING.md) y el [Código de conducta](CODE_OF_CONDUCT.md).

## Licencia

Este proyecto deriva de [github-readme-stats](https://github.com/anuraghazra/github-readme-stats). Se distribuye bajo la [licencia MIT](LICENSE).
