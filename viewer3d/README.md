# neurospot · viewer3d (prototipo, no apto para uso clínico)
Vite + React + TS + @react-three/fiber + drei. Componente `<Neuro3DViewer>` en `src/viewer/`. Diseño: `docs/04-design-system.md` (tokens copiados en `src/styles/tokens.css` desde `ui/src/styles/tokens.css`).

```
npm install && npm run dev            # http://127.0.0.1:5173
npm run build && npm run preview      # http://127.0.0.1:4173/  (?case=demo/…json, ?lod=low, ?theme=dark)
node scripts/ui-shots.mjs [baseUrl]   # capturas ui-* en screenshots-review/ + control de texto técnico y objetivos táctiles
```
Vista normal sin nada técnico. **`?debug=1`**: selector con todos los JSON, botones de API, estados de resolución con IDs (ok/fallback/capa no disponible), créditos, IDs en etiquetas, y los ganchos `window.__n3d` / `window.__n3dLoaded` (también en `npm run dev`). Los scripts de `pipeline/` que usan esos ganchos contra el build deben añadir `&debug=1` (o `?debug=1`) a la URL.

## Navegación
| | Táctil | Ratón / teclado |
|---|---|---|
| Rotar (con inercia) | 1 dedo | botón izquierdo |
| Zoom (con límites) | pellizco | rueda (hacia el cursor) / `+` `−` |
| Desplazar | 2 dedos | botón derecho / `Mayús`+arrastrar |
| Nombre de una estructura | toque → etiqueta 3 s | hover; clic la fija |
| Enfocar estructura | doble toque sobre ella | doble clic |
| Centrar en la lesión | doble toque en vacío / «Centrar lesión» | doble clic en vacío |
| Restablecer | «Restablecer» | `0` |
Vistas: Lateral izq./der. (del paciente), Superior, Inferior, Anterior, Posterior, Sagital medio (oculta el hemisferio contrario), Neuroeje; también tocando el cubo D–I / A–P / Sup.–Inf.
Panel «Estructuras»: lista fija del diseño (solo las que tienen malla en `layers.ts`), visibilidad, opacidad (en «Más»), estructuras no implicadas Sólido/Translúcido/Contorno, corteza translúcida automática si la lesión es profunda. «Aislar» atenúa todo salvo la estructura seleccionada o lo resaltado.
Al cargar un caso la cámara encuadra **solo las regiones con rol `lesion`** (radio mínimo 30 mm; si es interna al cráneo, la cámara queda fuera de la corteza); si el usuario mueve la cámara, ya no se re-encuadra.

## API
Prop `payload` (contrato `neuroloc.highlight/0.1`) o `ref` → `highlight(ids, lesionType?, role?)`, `setPayload(p)`, `clear()`, `getResolution()`, `setView(v)`, `resetView()`, `focusLesion()`, `focusRegion(id | ids)`.
Props de UI: `layers` (`{clave: {visible, opacity}}`, por defecto `layerDefaults(payload)`), `context`, `autoGhost`, `isolate`, `debug`.
Eventos: `onResolved(entries)`, `onRegionSelected({id,label,territory,territoryLabel} | null)`, `onViewChange(v)`, `onReady`.
Etiquetas: `label_short` del registro si existe (≤ 14 car. + lado), si no `name_es` sin paréntesis; nunca el ID. Sin `lesion_type` → color único `--nl-lesion-default` y sin leyenda de tipos.
Rendimiento: `frameloop="demand"`, DPR adaptativo (`PerformanceMonitor` + `AdaptiveDpr`, baja durante el gesto), etiquetas movidas por escritura directa al DOM (sin re-render de React por frame).
Pipeline de assets (reproducible desde los atlas originales): `pipeline/README.md` y `../docs/viewer3d-pipeline.md`. Créditos: `public/CREDITS.md`.

## Comprobación geométrica

Desde `viewer3d/`, ejecuta `npm run assets:audit`. El programa decodifica los GLB publicados, aplica las matrices de mundo y compara identificadores, medias de vértices y cajas por nivel. Verifica las etiquetas de hemimédula por vértice, los 30 niveles medulares y su orden bilateral. El límite de 40 mm detecta cajas anómalas como la antigua mezcla de C1 y S3–S5. Las diferencias de centroide dependen del muestreo y las cajas pueden solaparse en una curva. Estas métricas sirven para detectar regresiones geométricas y requieren interpretación anatómica.

Para regenerar estas capas con los atlas locales y el entorno de Python preparado según [el pipeline](pipeline/README.md), usa `bash pipeline/build_all.sh --raw ../atlas --skip-fetch --only cortex,spinal`. El LOD bajo recupera del alto cada segmento medular que desaparece durante el diezmado. El atributo secundario `_BAND` conserva la parcelación Desikan original en `_REGION`. Las bandas de cara, mano y brazo, tronco y pierna son esquemas definidos por las notas de `docs/atlas-registry-draft.json`. Se asignan por altura y distancia a la línea media con umbrales ilustrativos.
