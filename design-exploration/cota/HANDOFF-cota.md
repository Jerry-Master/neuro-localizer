# Cota · traspaso a implementación

Diseño: https://claude.ai/artifact/1mNG5bsa39LiBezW768r4y (página «★ Propuesta final»).
Capturas en `ref/`: F0 sistema, F1 retícula 3×3, F2 sección, F3 resultado, F4 niveles 2-3, F5 visor, F6 móvil (sufijo -l claro, -k oscuro).
Tokens: `tokens-D-cota.css` (prefijo `--nl-*`, tema con `data-theme`). Componentes: `components-D-cota.css`.

## Prompt para Claude Code (pegar en el worktree)
Implementa el rediseño «Cota» en `ui/src` siguiendo `design-exploration/cota/`. Fases, un commit por fase y comprobando tests y build al final de cada una:
1. Tokens y tema claro/oscuro: sustituir los `--nl-*` actuales por `tokens-D-cota.css`; radio 0, sin bordes de tarjeta, esquinas cortadas solo en acciones.
2. Componentes base: `VerdictPair` (✓/✗ por lado D/I), `LetterTag` (una letra), `ProbBar`, `Btn`, `Tag`, `KeyHint`, `IconRail`.
3. Exploración: retícula 3×3 de apartados (barra de progreso, alterados, «Resto normal»), vista de sección con binario primero; tras ✗ aparecen letras y grado. Omitido ≠ normal. MRC 5 cuenta como normal.
4. Visor: 5 iconos sin texto (lesión, capas, corte, búsqueda, más), menú contextual al tocar, panel de árbol/búsqueda, deslizadores (opacidad, corte, separación radial: reutilizar la que ya existe en la app), controles 3D estándar. Los hallazgos no van en el visor.
5. Resultado: nivel 1 (titular, frase con letras a·b·c enlazadas al 3D, escalera de probabilidades, hipótesis «en duda» desplegable con opciones a explorar, preguntas rápidas); nivel 2 matriz de evidencia; nivel 3 cadena auditada (regla, aporte por hallazgo, condiciones que faltan, «¿y si no estuviera?») con datos reales del motor `algo`, no los de ejemplo.
6. Móvil: mismas piezas con objetivos táctiles ≥44 px; retícula 3×3 y visor a pantalla completa.
7. Revisión (`revision.html`): aún sin diseñar en Cota; solo aplicar tokens.

Notas: porcentajes, reglas R3/R14/R22 y puntos de las capturas son de ejemplo. La capa de datos y el motor no cambian. Mantener accesibilidad: contraste AA, no depender solo del color (✓/✗ y letras).

## Crear el worktree
git worktree add ../neuro-localizer-cota -b design/cota
cd ../neuro-localizer-cota && claude
