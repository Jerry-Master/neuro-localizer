# 04b — Limpieza de la demo actual (NeuroDesign)

Objetivo: cumplir el listón del brief («CERO elementos técnicos o de debug en la UI: ni IDs internos, ni 'fallback', ni 'capa no disponible', ni estados de API, ni JSON»; navegación fluida también táctil).
Demo revisada: https://jerry-master.github.io/neuro-localizer/ . Es una SPA (WebFetch solo devuelve el HTML vacío), así que se ha auditado el **código fuente que publica el workflow** (`viewer3d/src/*`, `viewer3d/public/demo/*.json`, `viewer3d/index.html`) y las capturas `viewer3d/screenshots-review/*.png`. Líneas = estado del repo a 2026-11-28.
Responsables: **NeuroUI** = `viewer3d/src/App.tsx`, `app.css`, `index.html` y la futura `ui/`; **Neuro3D** = `viewer3d/src/viewer/*` y datos del atlas. Prioridad: P0 = bloquea la demo · P1 = muy visible · P2 = pulido.
Diseño de referencia: `docs/04-design-system.md` (tokens en `ui/src/styles/tokens.css`).
Decisiones VP (2026-11-28) y **terminología MedBot** (cerrada, 2026-11-28; `docs/04-design-system.md` v0.2 y `docs/medical-review.md` § «04-design-system.md — terminología MedBot»): pie de prototipo + nota de validación neurológica; demo solo en español; `side` siempre localizado en palabra completa; etiologías opcionales («indicada por ti»); panel «Estructuras» (nunca «Capas», nunca venas); umbrales de la escala ⚑ sin validar.

## A. Quitar (elementos técnicos / debug)
### Panel lateral (`App.tsx`) — NeuroUI
| P | Dónde | Qué quitar o cambiar |
|---|---|---|
| P0 | `App.tsx:61-68` (lista `res`) | **Eliminar entera**: muestra por región `✓ resaltado`, `↳ fallback`, `⚠ capa no disponible`, `✗ ID desconocido`, el ID de atlas (`ctx.l.precentral`) y el rol en inglés (`lesion`, `candidate`, `pathway`, `spared`). Sustituir por el resumen clínico de la `ResultCard` (diseño §9). |
| P0 | `App.tsx:13` (`STATUS`) | Eliminar el diccionario de estados técnicos. `onResolved` ya no debe alimentar texto de UI (solo, en dev, `console.debug`). |
| P0 | `App.tsx:57` | Eliminar el botón `API: highlight(['ctx.r.lobe_occipital'], 'hemorrhagic')` (estado de API + ID + enum inglés). |
| P0 | `App.tsx:46` y `:34` | Eliminar el aviso `⚠ Capa no disponible todavía: …`. Estructura sin modelo → se resalta la contenedora y, si procede, nota clínica en el panel de resultado (copy §10). |
| P0 | `App.tsx:11` | Quitar el caso `Prueba: tronco/médula no disponibles` del selector (y `demo/ids-no-disponibles.json`, `perf-combinada.json` del despliegue público). |
| P0 | `App.tsx:69` + `:31` | `Seleccionado: {label} ({id})` muestra el ID entre paréntesis. Mostrar solo el nombre en español y, mejor, en la etiqueta flotante del visor, no en el panel. |
| P0 | `App.tsx:60` + `demo/*.json` (`title`) | Títulos con «ejemplo ilustrativo, sin validar por MedBot» y «(sin malla propia → fallback a protuberancia; …)» (`tronco-abducens-izq.json`), «Escena combinada para medición». El título del caso debe ser clínico y limpio, rotulado como **caso de ejemplo** (contexto, no salida del motor; p. ej. «Caso de ejemplo: ictus isquémico de ACM izquierda, división superior»). El aviso de validación se sustituye por el pie de prototipo + nota neurológica (diseño §10.1). |
| P1 | `App.tsx:50-55` | Selector «Caso demo» con `(sin resaltado)`: es herramienta de desarrollo. Para la demo a Jose: sustituir por tarjetas/lista «Casos de ejemplo» con nombre clínico, o ocultar tras `?dev=1`. Quitar la opción `(sin resaltado)`. |
| P1 | `App.tsx:58` | Botón «Limpiar»: renombrar «Restablecer vista» / «Nuevo caso» según función; quitar `setCaseFile('')` como mecanismo visible. |
| P1 | `App.tsx:70` | Texto «Toca/clic sobre la corteza…» → pista de gestos descartable en el visor (diseño §8.1); «corteza» es incorrecto cuando hay tronco/médula. |
| P1 | `App.tsx:71-72` | «Créditos y licencias» abre un `<pre>` con Markdown crudo (`CREDITS.md`). Mover a pantalla «Acerca de» con formato; enlace discreto en el pie. |
| P2 | `App.tsx:28` | Sin estado de error si falla `fetch` del caso (pantalla vacía silenciosa). Añadir `InlineNotice` con copy §10 («No se ha podido cargar el caso…»). |
| P2 | `App.tsx:49` | Título «NeuroLoc · Visor 3D»: pasar a «NeuroLoc» + «Resultado» según pantalla. |
| P2 | `index.html:7` | `<title>NeuroLoc · Visor 3D (prototipo)</title>` → «NeuroLoc». Añadir favicon real (`index.html:6` usa `data:,`). |
| P2 | `App.tsx:16,41` | Parámetros de URL `lod`, `base`, `case`: válidos para desarrollo; no exponer en la UI. |

### Visor (`viewer/`) — Neuro3D
| P | Dónde | Qué quitar o cambiar |
|---|---|---|
| P0 | `Neuro3DViewer.tsx:194` | Tooltip: `{label} <code>{hover}</code>` → quitar el `<code>` con el ID. Solo el nombre en español. |
| P0 | `registry.ts:22` | `label(id)` devuelve el **ID crudo** si no hay nombre. Devolver `null` y no mostrar etiqueta. |
| P0 | `Neuro3DViewer.tsx:218` | La etiqueta al pasar solo funciona con `pointerType === 'mouse'`: en móvil no hay etiqueta salvo tras `onPick` (que va al panel). Mostrar etiqueta flotante al tocar (diseño §8.5). |
| P1 | `Neuro3DViewer.tsx:195` | «Cargando atlas…» sin estilo ni estado de error → «Preparando el atlas…» con esqueleto, y error con «Reintentar» (copy §10). |
| P1 | `Neuro3DViewer.tsx:37-40,144` | `hashTint`: tinte HSL pseudoaleatorio por parcela (corteza «manchada» en las capturas) que compite con el color de lesión. Sustituir por tonos neutros del sistema (`--nl-sys-*`) y, solo en modo «territorios», una rampa discreta. |
| P1 | `layers.ts:8,19` y demás | Las estructuras con `url: null` (`deep`, `pns`) deben ocultarse del panel **«Estructuras»**; ninguna «pendiente» visible. Renombrar `name_es` a la lista MedBot §3.1 (Corteza cerebral, Sustancia blanca, Núcleos profundos, Cerebelo, Tronco del encéfalo, Pares craneales, Médula espinal, Raíces, plexos y nervios, Arterias, Territorios arteriales). No listar venas. |
| P1 | `styles.ts:9-13`, leyenda `App.tsx:43-45` | Leyenda: «Localización más compatible» · «Posible afectación» · «Vía implicada» · «Sin signos de afectación». Sin tipo indicado por el médico: un solo color (`--nl-lesion-default`) y **sin leyenda de tipos**. Actualizar `LESION_COLORS` a la lista de etiologías de diseño §2.2 (inflamatoria e infecciosa separadas; tumoral; malformación dentro de Vascular). |
| P2 | `Neuro3DViewer.tsx:192` | `OrbitControls` sin límites de zoom ni inercia (`enableDamping={false}`) ni `touches` configurados: añadir `minDistance/maxDistance`, damping, doble toque para centrar (diseño §8.1). |
| P2 | `Neuro3DViewer.tsx:183-185,227-230` | Colores y fondo del canvas y `tipStyle` en línea (hex sueltos `#1b2330`, `#0e131a`, `rgba(0,0,0,.65)`) → leer de tokens (`--nl-viewer-*`). |
| P2 | `Neuro3DViewer.tsx:184` | `window.__n3d = st` (hook de depuración global) → solo en `import.meta.env.DEV`. |

## B. Cambiar (estructura y diseño visual)
| P | Dónde | Cambio |
|---|---|---|
| P0 | Pantalla completa, `App.tsx:36-76` | La demo es **un visor con un panel de depuración al lado**. Cambiar a flujo: Exploración → Localizar → Resultado (layouts en diseño §4). Para la demo mínima: pantalla de resultado con visor + `ResultCard` (localización, territorio compatible, naturaleza solo si el médico la indicó, razonamiento) y casos de ejemplo. |
| P0 | Visor sin controles | No existen estructuras por sistema, aislar/transparencia ni vistas predefinidas (solo rotar/zoom por defecto). Listón de la demo: implementar `ViewerToolbar` (diseño §8) — responsable **Neuro3D** (lógica) + **NeuroUI** (barra y paneles «Estructuras»). |
| P1 | `App.tsx:38`, `app.css:4` | **Quitar el banner rojo** `#b00020` a todo el ancho (alarma visual constante). El aviso de prototipo es un **pie discreto al final del resultado**, texto exacto: «Herramienta de apoyo en fase de prototipo; no sustituye el juicio clínico» (diseño §10.1). Sin franja fija. |
| P1 | `app.css:21-25` | Móvil: visor 56vh + panel debajo con scroll; sin barra de acción, sin hoja. Rehacer: visor `46dvh` + hoja arrastrable (diseño §4.1). Un único breakpoint (700 px): añadir tablet y escritorio (720/1100). |
| P1 | `app.css:10` | Botones/`select` a 12 px con `padding: 5px 8px` ≈ 27 px de alto: **por debajo del objetivo táctil** (44 px) y del mínimo de 16 px en inputs (zoom iOS). |
| P1 | `app.css:7` | Panel fijo de 360 px; en escritorio debe ser 420 px sticky (`--nl-side-panel-w`) y compartir columna con el formulario. |
| P1 | `app.css:2,4,7,10,14-17,19-20,26` | ~15 hex y rgba sueltos, sin variables, solo modo oscuro, sin modo claro. Migrar a `var(--nl-*)` (tokens listos). |
| P2 | `app.css:2` | `font: 14px system-ui` global; usar `--nl-font-sans`, cuerpo 16 px, escala del diseño §2.1. |
| P2 | `app.css:15` | Estilo `code` (azul monoespaciado) solo existe por los IDs: se elimina con ellos. |
| P2 | `app.css:16,26` | Leyenda y aviso superpuestos con `rgba` negro: leyenda → chip con `--nl-viewer-label-*`; el aviso `unavail` se borra (§A). |
| P2 | Accesibilidad | Sin `aria-label` en controles del visor; el `<a href="#">` de créditos es un botón; colores de estado dependen solo del tono (verde/ámbar/rojo) → icono + texto. |

## C. Etiquetas anatómicas y terminología
- Registro `viewer3d/public/registry.json` (1572 regiones): **todas las etiquetas están en español** y ninguna es un ID; sin hallazgos en inglés. OK.
- Riesgo: IDs/rol/tipo de lesión en inglés si se filtran por `r.entry.role` (`App.tsx:66`) o `lesion_type` (`App.tsx:32`, fallback `'unspecified'`). Mapear siempre vía diccionario es/en.
- Etiquetas 3D: máximo 14 caracteres sin el lado; sufijo « izq.»/« der.» o chip I/D. Glosario en MedBot §3.4: «C. motora» (nunca «M1»), «Bulbo lateral» (sin Wallenberg), «Simpáticas desc. T3 der.» para nombres largos de médula. El nombre completo va al detalle. Cubo de orientación: **Sup.–Inf.**, no S–I.
- Correcciones del registro (Neuro3D): «Par craneal 5 (Trigémino)» → «Nervio trigémino (V)»; «Bulbo lateral (grupo Wallenberg)» → «Bulbo lateral»; «Precentral» → «Corteza motora primaria (giro precentral)» en el detalle.

## D. Orden sugerido para la próxima demo
1. (P0, NeuroUI, ½ día) Quitar lista de estados, botón API, avisos de capa, caso «Prueba», IDs en `picked` y títulos con «MedBot»/«fallback». Es limpieza trivial: un commit pequeño.
2. (P0, Neuro3D) Tooltip sin ID; `label()` sin fallback a ID; etiqueta al tocar; sin tinte aleatorio.
3. (P0, NeuroUI) `ResultCard` y layout móvil/escritorio con `tokens.css`.
4. (P0, Neuro3D+NeuroUI) Barra del visor: Estructuras, aislar/transparencia, vistas, restablecer. Cubo «Sup.–Inf.».
5. (P1) Estados de carga/error, leyenda en lenguaje clínico, límites de cámara, pista de gestos.
6. VP revisa capturas móvil (390×844) y escritorio (1440×900), modo claro y oscuro, antes de enseñar a Jose.
