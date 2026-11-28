# Visor 3D — medición de rendimiento (2026-11-28)

**Script:** `viewer3d/pipeline/perf.mjs` (`npm run preview` + `npm run perf`). Resultados crudos: `viewer3d/pipeline/out/perf-results.json`.
**Entorno:** Chromium headless (Chrome del box) con **render por software SwiftShader** (no hay GPU), CPU 4x más lenta (CDP `Emulation.setCPUThrottlingRate`), viewport móvil 390×844 con **DPR 3**. El visor limita el DPR a 2 (`dpr={[1,2]}`), así que el canvas real es 780×945 px. Servidor `vite preview` local (sin red, sin compresión).
**Método:** carga = ms desde el inicio de la navegación hasta tener las capas cargadas y coloreadas. Después, 10 s rotando la cámara en un bucle `requestAnimationFrame` que llama a `renderer.render()` en cada frame. Por frame se mide:
- **intervalo entre frames** → FPS medio y p5 (percentil 5 de FPS = frames más lentos);
- **CPU de envío** = tiempo de `renderer.render()` en JS (three.js: matrices, culling, draw calls). Sufre el throttling 4x;
- **"GPU" (SwiftShader)** = tiempo hasta completar el frame, forzado con `readPixels` de 1 px. Aquí lo hace la CPU (rasterizador por software) y **no representa una GPU móvil real**.

> ⚠ **Los FPS de esta tabla NO son representativos de un móvil.** Están dominados por la rasterización por software de SwiftShader, que en un móvil real hace la GPU, entre uno y dos órdenes de magnitud más rápida en este tipo de escena. Lo representativo es la columna de **CPU de envío** (con throttling 4x) y los **conteos** (triángulos, draw calls, bytes).

Segunda pasada (17:10 hora de Madrid, UTC+1), con la capa de vasos y las capas de tronco y médula del otro proceso. La primera pasada (sin vasos) daba 6,9/12,1 FPS en ACM alto/bajo; la variación entre pasadas en SwiftShader es de ±10–20 %.

| Escenario | Carga (ms) | FPS medio | FPS p5 | CPU envío media (ms) | "GPU" SwiftShader (ms/frame) | Triángulos | Draw calls | Descargado (KB, sin comprimir, incluye JS) |
|---|---|---|---|---|---|---|---|---|
| ACM (corteza + territorios), LOD alto | 1087 | 6,5 | 5,5 | 1,38 | 149 | 204 824 | 3 | 2517 |
| ACM (corteza + territorios), LOD bajo | 998 | 10,4 | 8,6 | 1,27 | 92 | 81 944 | 3 | 1818 |
| Solo corteza, LOD alto | 930 | 9,4 | 6,7 | 1,12 | 104 | 163 840 | 2 | 2291 |
| Solo corteza, LOD bajo | 913 | 19,4 | 15,0 | 0,85 | 49 | 40 960 | 2 | 1592 |
| **Oclusión M1 (corteza + territorios + vasos), LOD alto** | 1063 | 5,5 | 4,3 | 1,22 | 180 | 240 778 | 4 | 2887 |
| **Oclusión M1 (corteza + territorios + vasos), LOD bajo** | 1035 | 10,3 | 8,6 | 1,24 | 93 | 95 674 | 4 | 2027 |
| **Combinada: corteza + territorios + vasos + tronco + médula, LOD alto** | 1702 | 4,5 | 3,7 | 1,77 | 217 | 359 874 | 8 | 3692 |
| **Combinada: corteza + territorios + vasos + tronco + médula, LOD bajo** | 1038 | 8,2 | 5,5 | 1,65 | 118 | 143 145 | 8 | 2375 |
| ACM, LOD alto, **DPR 1** (control de coste de relleno) | 1022 | 8,5 | 6,0 | 1,08 | 114 | 204 824 | 3 | 2517 |

Uso: `node pipeline/perf.mjs http://127.0.0.1:4173/neuro-localizer/` (el build de producción usa la base de GitHub Pages `/neuro-localizer/`). El caso «Combinada» usa `public/demo/perf-combinada.json` (solo para medir, no es un caso clínico).

## Lectura
- **CPU:** el envío de un frame cuesta unos 1 ms incluso con la CPU 4x más lenta (p95 menor de 3 ms). Con 2–3 draw calls y sin bucle continuo (`frameloop="demand"`), la CPU no limita: cabe de sobra en 16,6 ms (60 FPS).
- **"GPU":** en SwiftShader el coste escala sobre todo con los **triángulos**: unos 40 ms para 41k, unos 97 ms para 164k y unos 141 ms para 205k. Con DPR 1 (un cuarto de píxeles) solo baja de 141 a 99 ms, así que domina el coste por vértice o triángulo del rasterizador por software, no el relleno.
- **Vasos:** la capa añade 36k tri (LOD alto) / 14k (bajo) y 1 draw call. Al resaltar vasos, la corteza pasa a semitransparente (opacidad 0,5), lo que añade mezcla alfa: en SwiftShader, oclusión M1 alta 180 ms frente a 149 ms de ACM. CPU sin cambios (≈1,2 ms).
- **Escena completa** (5 capas, 8 draw calls): 360k tri con LOD alto, **por encima del tope de 300k de clase A**; con LOD bajo 143k, dentro del tope de 150k de clase B. Recomendación: en móvil, LOD bajo para tronco, médula y vasos aunque la corteza vaya en alto (≈260k).
- **Presupuesto (02-atlas-ids §5):** la escena ACM con LOD alto (205k tri, 3 draw calls) está dentro del tope de 300k tri para clase A; con LOD bajo (82k) está dentro del tope de 150k para clase B. Draw calls muy por debajo de 100.
- **Carga:** de 0,9 a 1,3 s en local con la CPU 4x más lenta (decodificación meshopt, parseo y coloreado por vértice incluidos; la red no cuenta). La descarga real (gzip/brotli) es menor que la columna "Descargado": JS de unos 336 KB gz, `cortex.41k.glb` de unos 767 KB gz, `territories_deep.glb` de unos 168 KB gz, `vessels.high.glb` 380 KB (215 KB el LOD bajo).

## Limitaciones de la medición
- Sin GPU: los FPS absolutos no sirven para decidir. **Pendiente** medir en dispositivos reales: clase A (≈ iPhone 12 / Snapdragon 7xx) y clase B (gama baja de 3 GB), con Safari Web Inspector o Chrome remote debugging.
- El throttling de CDP solo ralentiza el hilo principal del renderer, no el proceso GPU donde corre SwiftShader.
- No se midió la memoria GPU. Estimación por geometría: unos 6 MB (LOD alto, posiciones y normales cuantizadas + `_region`/`_terr` + color float32).
- La rotación es sintética (cámara orbitando a ritmo constante), sin interacción táctil real.
