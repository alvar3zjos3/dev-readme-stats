# Contribuir a Dev Readme Stats

Crea una rama desde `master`, incluye pruebas para el comportamiento que cambies y abre un PR. Respeta el [Código de conducta](CODE_OF_CONDUCT.md) y la [licencia MIT](LICENSE). Para comunicar una vulnerabilidad sigue la [política de seguridad](SECURITY.md).

## Desarrollo local

Usa Node.js 26 LTS, indicado en [`.nvmrc`](.nvmrc). Los mínimos de las ramas compatibles figuran en [`package.json`](package.json). La instalación de CI omite los scripts del ciclo de vida, incluida la activación de Husky. Las pruebas utilizan credenciales ficticias y respuestas simuladas.

```bash
npm ci --ignore-scripts
npm run typecheck
npm run lint
npm run format:check
npm test -- --maxWorkers=2
npm run test:e2e -- --runInBand
npm run bench
npm run check:docs
npm audit
```

El [contenedor de desarrollo](.devcontainer/devcontainer.json) instala la CLI nativa de Vercel para Ubuntu con una versión fija y los scripts de instalación desactivados. El flujo de pruebas compara esa versión con la estable de npm los lunes y en ejecuciones manuales. Si aparece un aviso, comprueba la nueva CLI con `vercel --version` antes de actualizar la configuración del contenedor.

El chequeo de tipos usa `checkJs` sin emitir archivos para `api`, `src` y `express.js`. El comando `npm run typecheck` invoca el compilador de TypeScript 7 instalado con el alias `@typescript/native`. ESLint aún necesita la API de TypeScript 6, por lo que ambas versiones se instalan solo para desarrollo. Al actualizarlas, comprueba la compatibilidad con `npm ci --ignore-scripts --strict-peer-deps` y `npm ls typescript @typescript/native`.

Revisa las versiones forzadas de `glob`, `minimatch` y `jsdom` cuando sus dependientes acepten las versiones corregidas sin ellas.

Para probar tarjetas en Express, ejecuta `node express.js` con las variables de [despliegue](readme.md#despliegue) adecuadas. Usa `NODE_ENV=development` para desactivar la caché. El [flujo manual de despliegue](.github/workflows/e2e-test.yml) solo ejecuta las comprobaciones HTTPS si la variable de repositorio `VERCEL_PREVIEW_URL` apunta a un origen accesible sin credenciales.

## Integración con la Action

1. Si cambias `src/`, `api/`, `themes/index.js` o las dependencias de ejecución, prueba primero el motor. Publica el commit en una rama y conserva su historial durante el merge.
2. En [el productor](https://github.com/alvar3zjos3/dev-readme-stats-action), fija el commit revisado del motor en `package.json`, actualiza el enlace de su README y regenera `pnpm-lock.yaml` con `pnpm install --ignore-scripts`. Revisa la integridad del archivo y los resultados de CI.
3. En el consumidor fija el SHA de 40 caracteres de la Action en [update-stats.yml](.github/workflows/update-stats.yml) y en el ejemplo YAML y el enlace de [la guía de uso](readme.md#github-actions). Revisa las propuestas de Dependabot con el mismo criterio.
4. Si se reescriben los commits durante el merge, vuelve a fijar los SHA y repite las pruebas. Comprueba en CI el despliegue y el PR de datos por separado.

Ejecuta `node scripts/check-action.js --ref` desde esta raíz. En un checkout independiente del productor situado en ese commit instala con `pnpm install --frozen-lockfile --prod --ignore-scripts`. Vuelve aquí y ejecuta `node scripts/check-action.js ../dev-readme-stats-action`. El arnés verifica los cuatro lotes, la idempotencia, archivos ausentes o dañados y el README en un directorio temporal.

El [flujo de pruebas](.github/workflows/test.yml) también compara el motor instalado con los archivos locales al ejecutarse manualmente y los lunes a las 04:37 UTC. Un desfase exige revisar los cambios del motor y actualizar ambos repositorios en orden. La generación de tarjetas usa una programación independiente y abre un PR para revisión.

## Temas y traducciones

La incorporación de temas nuevos está pausada. Tras las pruebas de un PR, el [etiquetador](.github/workflows/label-pr.yml) usa los metadatos de GitHub sin ejecutar código de la propuesta. Solo tramita ejecuciones asociadas a un único PR abierto y al mismo commit en la rama base `master`. El cierre automático requiere la etiqueta `themes` y que el único archivo cambiado sea `themes/index.js`. Los casos sin asociación inequívoca requieren revisión manual. Para personalizar tu perfil, consulta [las opciones de las tarjetas](readme.md#opciones).

Si corriges un tema existente, ejecuta `npm run theme-readme-gen` y revisa el diff. El generador de [la galería](themes/README.md) sustituye solo el bloque entre `<!-- THEMES:START -->` y `<!-- THEMES:END -->`. Si el documento ya existe y falta un marcador, restáuralo desde el historial. No lo regeneres borrando el archivo.

Para incorporar un idioma añade sus entradas en [las traducciones](src/translations.js), actualiza la [lista de códigos](readme.md#idiomas-disponibles) y comprueba el renderizado.

## Diagnóstico

- Si falla una consulta de GitHub, comprueba los permisos y la cuota. Para `stats` se puede configurar `STATS_TOKEN` con el mínimo acceso de lectura. No amplíes los permisos del trabajo de generación para solucionar un fallo al abrir un PR.
- Si falla la creación del PR, comprueba en **Settings → Actions → General → Workflow permissions** que se permite a Actions crear PRs. Solo `create_pr` usa escritura en este flujo.
- Si faltan tiempos, revisa la visibilidad del perfil público de WakaTime. Si aparecen lenguajes de terceros, revisa las reglas Linguist en `.gitattributes` del repositorio de origen.

Para [reportar un fallo funcional](https://github.com/alvar3zjos3/dev-readme-stats/issues/new/choose), indica la tarjeta, el SHA, las opciones sin datos sensibles, el resultado esperado y los pasos de reproducción.
