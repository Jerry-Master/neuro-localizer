# NeuroLoc · e2e críticos (Playwright)

Flujos cubiertos (`critical.spec.ts`): rellenar el formulario («No explorado» + un hallazgo) y Localizar; resultado con cero hallazgos; abrir y salir del visor 3D a pantalla completa por Cerrar, Reducir, Esc y Atrás; clic fantasma tras Cerrar/Reducir en táctil (×5 dentro del test). En cada test fallan también los errores de consola, `pageerror` y HTTP ≥ 400.

Proyectos: `webkit-iphone15` y `chromium-pixel7` (táctil, `tap()`), `desktop-chrome` y `desktop-safari` (ratón: `tap()` se convierte en `click()`).

**Requisitos:** Node 22; `npm ci` en `viewer3d/` y `ui/`; `npx playwright install --with-deps chromium webkit` (en `ui/`).

**Comando (todo: build + servidor + 4 proyectos):**

```bash
cd ui && npm run e2e
npm run e2e -- --project=webkit-iphone15   # un solo proyecto
E2E_PORT=4391 npm run e2e                  # si el puerto 4175 está ocupado
```

**Salidas:** informe HTML `ui/e2e/build/report/html/` (`npx playwright show-report e2e/build/report/html`), JSON `ui/e2e/build/report/results.json`, trazas `ui/e2e/build/test-results/`, capturas por proyecto `docs/screenshots-qa/steps/<proyecto>/` y de fallos `docs/screenshots-qa/FAIL__*.png`. Rutas cambiables con `E2E_REPORT_DIR`, `E2E_OUTPUT_DIR`, `E2E_SHOTS_DIR`. `ui/e2e/build/` está ignorado por git.

**CI:** `.github/workflows/pages.yml` ejecuta vitest, typecheck y `npm run e2e` en el job `e2e`; `deploy` necesita `[build, e2e]`. Sin reintentos.
