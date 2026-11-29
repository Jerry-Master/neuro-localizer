# Exploración de diseño NeuroLoc (29 nov 2026)

Lienzo con las 39 pantallas: https://claude.ai/artifact/1mNG5bsa39LiBezW768r4y

Contenido de esta carpeta (no toca el código de la app):
- `tokens-*.css`: tokens de cada sistema con nombres `--nl-*`, listos para reemplazar `ui/src/styles/tokens.css`.
- `components-*.css`: CSS de los componentes tal como aparecen en el lienzo (fila binaria, regla de escala, lámina/HUD del visor, marcas de estado, botones).

Migración sugerida:
1. Elegir sistema y variante en el lienzo.
2. Cambiar tokens y radios (`--nl-radius-*` a 0).
3. Fila de hallazgo: binario Normal/Alterado; la escala (MRC, ROT, grado) solo tras Alterado (MRC 5 = Normal).
4. Resultado en tres niveles: titular, prueba bajo demanda, razonamiento completo.
5. Visor: máximo 4 destinos visibles + recorrido guiado.
Las fuentes son Google Fonts; el prototipo no las incluye en el bundle.
