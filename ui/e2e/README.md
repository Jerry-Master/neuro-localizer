# neurospot · e2e críticos (Playwright)

Flujos cubiertos: `critical.spec.ts` (rellenar el formulario con «No explorado» + un hallazgo y Localizar; resultado con cero hallazgos), `fullscreen.spec.ts` (Localizar un caso de ejemplo, Ampliar y salir con un ciclo por cada vía: Cerrar, Reducir, Esc —solo escritorio— y atrás; Cerrar/Reducir pulsables de verdad y sin overlay ni body bloqueado; en táctil, clic fantasma ×3 tras Cerrar y tras Reducir, `E2E_GHOST_REPEAT` cambia las repeticiones; las esperas «ha abierto / ha salido» se hacen dentro de la página y solo fallan tras `E2E_QUIET_MS` (5000 ms) de hilo principal en reposo sin llegar al estado: el WebGL por software bloquea la página varios segundos por fotograma y un sondeo desde el runner mide la máquina, no la app), `pathway.spec.ts` (vía completa en el visor, a DPR 1 y con reintento idempotente del toque en «Buscar estructura»; en móvil recorre 3 estaciones, en escritorio las 6) , `v3.spec.ts`, `navigation.spec.ts` (pasar de un apartado a otro, completar lo dictado y volver de Evolución), `dictate-search.spec.ts` (dictado con fechas y hoja «Debilidad»), `notes.spec.ts` (campos anotados y patrones sensitivos), `file.spec.ts` (guardar y abrir una exploración), `review-evidence.spec.ts` (página de revisión, también en móvil) y `evolution.spec.ts` (exploraciones fechadas: línea temporal, cambios, «Nueva fecha», fin del shock medular, reevaluar y evolución en el resultado, mejoría, preferencia «Todo», escala del eje). Los ficheros `_*.spec.ts` son auxiliares de capturas y no entran en la suite. En cada test fallan también los errores de consola, `pageerror` y HTTP ≥ 400.

Proyectos: `webkit-iphone15` y `chromium-pixel7` (táctil, `tap()`), `desktop-chrome` (ratón: `tap()` se convierte en `click()`).

**Requisitos:** Node 22+ (24 en el job `checks` por `algo`); `npm ci` en `viewer3d/` y `ui/`; en local, `npx playwright install --with-deps chromium webkit` (en `ui/`). En CI no hace falta: usa la imagen oficial de Playwright. Sin las librerías de WebKit del sistema: `PW_WEBKIT_LD_LIBRARY_PATH=<dir con libs>` o `PW_WEBKIT_EXECUTABLE=<script que arranca WebKit>`.

**Comando (todo: build + servidor + 3 proyectos):**

```bash
cd ui && npm run e2e
npm run e2e -- --project=webkit-iphone15   # un solo proyecto
E2E_PORT=4391 npm run e2e                  # si el puerto 4175 está ocupado
npm run e2e:changed                        # en local: solo las specs cambiadas frente a origin/main, en escritorio
```

**Salidas:** informe HTML `ui/e2e/build/report/html/` (`npx playwright show-report e2e/build/report/html`), JSON `ui/e2e/build/report/results.json`, trazas `ui/e2e/build/test-results/`, capturas por proyecto `ui/e2e/build/shots/steps/<proyecto>/` y de fallos `ui/e2e/build/shots/FAIL__*.png`. Rutas cambiables con `E2E_REPORT_DIR`, `E2E_OUTPUT_DIR`, `E2E_SHOTS_DIR`. `ui/e2e/build/` está ignorado por git.

**CI:** `.github/workflows/ci.yml` en cada PR, jobs en paralelo: `checks` (tests del motor, vitest, typecheck) y `e2e (<proyecto>)`, un runner por proyecto y dos para `desktop-chrome` (`--shard=1/2` y `2/2`: solo tardaba 05:31 y el límite es 5 min) (`npm run e2e -- --project=<proyecto>`, dentro de la imagen oficial `mcr.microsoft.com/playwright` de la versión del lockfile: navegadores ya instalados). El job `e2e` (check obligatorio) agrega el resultado; los PR que solo tocan `docs/` o `.md` se saltan los tests. Un artefacto `e2e-report-<proyecto>` por runner (`-1` y `-2` en escritorio). Sin reintentos. `E2E_WORKERS` cambia los workers (2 por defecto).
