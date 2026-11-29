# Revisión de reglas en Cota — handoff de integración

Diseño: canvas «★ Revisión final» (https://claude.ai/artifact/1mNG5bsa39LiBezW768r4y). Capturas de referencia en `ref/`.
Rama: `design/cota-revision` (worktree `.worktrees/cota-revision`, partida de `main`). Código actual: `ui/src/review/ReviewApp.tsx` + `review.css`, página `ui/revision.html`.

## Idea
La unidad es la **regla pequeña**, no la patología. Se revisa una a una: ver su condición («Se activa si…», con ✓/✗ al probar un caso) y dar veredicto. El avance se mide por nivel/familia.

## Tres familias de reglas (139)
| Pestaña | Fuente (`algo`) | Nº | Navegación izquierda |
|---|---|---|---|
| Localización | `LOCALIZE` (29 + 28 aproximadas `coarse`) | 57 | **Mapa por niveles** (neuroeje con pines: Corteza, Subcortical, Tronco, Cerebelo, Médula, Raíz y plexo, N. periférico) + chips para Pares craneales, Vía visual, Sin nivel |
| Signos derivados | `DERIVE` (`DRV-*`, sin patología) | 35 | Lista de **familias** por prefijo del id (MOT, SEN, RAD, PN, CTX, CRB, AUT, CN, UMN/LMN, SAC) |
| Discriminadores | `DISCRIMINATORS` (`DSC-*`) | 47 | Lista por regla que los usa (misma estructura que Signos) |
Cada pin/familia: barra segmentada (conforme azul · objeción naranja · dudas tinta · pendiente gris) + `revisadas/total`.

## Layout escritorio (1440): 3 columnas
`430 mapa|familias · 380 lista de reglas del nivel · 1fr detalle`. Barra superior: pestañas, progreso global `37 / 139` con barra segmentada, «Probar con un caso» (chip azul cuando hay caso), Exportar.
- **Lista**: título del nivel, buscador (`/`), filtros (Pendientes, Objeciones, Se activa con el caso, Aproximadas), filas con cuadrado de estado, nombre, id mono, estado de validación, marca «SE ACTIVA». Grupo plegable «Aproximadas · red de seguridad». Botón «Siguiente pendiente ⏎».
- **Detalle**: chips (nivel, validación, id, «Se activa · lado»), título, árbol «Se activa si…» (operadores TODAS/AL MENOS n con contador `k de n`, hojas ✓/✗ si hay caso; hojas que vienen de un signo derivado llevan enlace `DRV-…`), 3 bloques (Explica · En contra · Se resalta en 3D), **veredicto** fijo abajo.
- **Regla sin patología** (Signos derivados): en vez de «Explica/En contra», muestra «Produce el signo» (`code`, p. ej. `SIGN.HORNER`) y «La usan» (reglas de localización cuya `when` referencia ese signo → clic navega).

## Componentes (ver VR0)
- Veredicto: 3 botones de esquinas cortadas `Conforme ✓ (azul) · Objeción ✗ (naranja) · Dudas ? (tinta)`, atajos **C / O / D**, comentario debajo. Conforme/Objeción/Dudas se guardan como hoy (`Verdict`, `localStorage nl.review.v1.<ruleset>`).
- Estado de regla: cuadrado 24 px (✓ azul, ✗ naranja, ? tinta, vacío = pendiente).
- Árbol: sin caso = viñeta; con caso = ✓ azul / ✗ naranja + texto atenuado en las que fallan.
- Etiquetas: Validada (azul claro) · Corregida · Pendiente · Se activa (naranja claro) · Aproximada.
- Atajos: `C/O/D` veredicto, `⏎` siguiente pendiente, `/` buscar, ↑↓ regla.

## Móvil (VR3)
Una pantalla = una tarea: (1) pestañas + mapa compacto con 3 pines + lista del nivel; (2) detalle con árbol y **veredicto fijo abajo**; (3) familias de signos. Mapa y lista son la misma navegación: tocar pin filtra la lista.

## Tokens
Los de `ui/src/styles/cota.css` (ya en main): `--nl-*`, radio 0, `--nl-cut`, Barlow Semi Condensed/Condensed, azul = conforme/normal, naranja = objeción/alterado; claro y oscuro con `data-theme` / `prefers-color-scheme`. Importar `cota.css` en `review/main.tsx` (ya cargan fuentes).

## Datos reales a usar
- Nivel de cada regla: `r.hyp.level` (`cortex, subcortical, brainstem, cerebellum, spinal_cord, root, plexus, peripheral_nerve` + `coarse`: `cranial_nerve, visual_pathway, hemisphere, cns/pns_unspecified, undetermined`).
- Familia de signos: segundo segmento del id (`DRV-AUT-001` → AUT).
- «La usan»: buscar `code` del DRV dentro de `JSON.stringify(r.when)` de cada LOCALIZE.
- Estado de validación: `approved | corrected_pending_recheck | pending`.
- Caso de prueba: `runTrace(exam)` ya devuelve el árbol con `ok` por nodo (componente `Tree` actual).

## Pasos sugeridos
1. Reestructurar `ReviewApp` en 3 columnas con estado `{tab, group, ruleId}`; agrupar reglas por nivel/familia con `useMemo`.
2. `LevelMap` (SVG neuroeje con pines posicionados por nivel) y `FamilyList`.
3. `RuleList` + `RuleDetail` (reutilizar `Tree`, `condToNode`, `nodeText`).
4. `VerdictBar` con atajos; «Siguiente pendiente».
5. Contadores de avance por grupo y global; export JSON/CSV sin cambios (incluir `kind: localizacion|signo|discriminador`).
6. Móvil: una columna con navegación lista → detalle.
7. Tests: progreso por grupo, «La usan», atajos.
