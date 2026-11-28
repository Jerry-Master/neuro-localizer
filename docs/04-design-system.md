# 04 — Sistema de diseño (NeuroDesign) · v0.1

Estado: base inicial + decisiones de VP (2026-11-28). Tokens en `ui/src/styles/tokens.css` (variables CSS `--nl-*`, claro/oscuro). Alineado con `docs/00-project-brief.md` (listón de la demo), `docs/03-ui-spec.md` (v0.3), `docs/decisions.md` (contrato 0.2.1, enum `side`) y `viewer3d/src/viewer/styles.ts`.
Idioma de la demo: **solo español clínico**. Todo el copy vive en un diccionario i18n (estructura de claves en §11.3) para añadir EN más tarde sin tocar componentes. Limpieza de la demo actual: `docs/04b-demo-cleanup.md`.

## 1. Principios
1. **Clínico.** Parece una herramienta de consulta, no un panel de desarrollo. Vocabulario y abreviaturas de neurología (D/I, MRC, ROT, ACM), nunca nombres de campos del JSON.
2. **Limpio, sin ruido técnico.** Prohibido en pantalla: IDs de atlas (`ctx.l.precentral`), `fallback`, «capa no disponible», estados de API, JSON, nombres de roles/enums en inglés (`lesion`, `candidate`), botones de depuración, textos «prueba»/«ejemplo ilustrativo, sin validar por MedBot» (ver §11.4 para el aviso legítimo).
3. **Omitido ≠ normal** (03 §1). El diseño distingue visualmente *no explorado*, *normal*, *alterado* y *sin confirmar*; nunca un valor por defecto que parezca «normal».
4. **Nada entra al motor sin confirmar** (03 §1, §6). Lo que viene de voz/foto siempre se ve como «sin confirmar» hasta que el médico actúa.
5. **Un dedo, una mano.** Pensado para móvil junto a la cama del paciente: objetivos ≥ 44 px, controles frecuentes al alcance del pulgar, lo poco frecuente plegado en «Más».
6. **Accesible.** Contraste AA, nunca solo color (siempre icono + texto), paleta apta para daltonismo, foco visible, `prefers-reduced-motion`.
7. **Honesto con la incertidumbre.** Hipótesis ordenadas con lenguaje graduado («más compatible», «posible»), sin porcentajes engañosos ni falsa precisión.

## 2. Tokens (`ui/src/styles/tokens.css`)
Todos los componentes consumen `var(--nl-*)`; nada de hex sueltos en CSS/TSX. Tema: `prefers-color-scheme` por defecto; forzable con `<html data-theme="light|dark">`.

### 2.1 Tipografía
| Token | Valor | Uso |
|---|---|---|
| `--nl-font-sans` | Inter → system-ui | Todo el texto (sin descargar fuentes en el prototipo: la pila de sistema basta) |
| `--nl-text-xs/sm/md/lg/xl/2xl` | 12/14/16/18/22/28 px | xs solo auxiliar (nunca dato clínico); **md (16) en campos** para evitar zoom de iOS; xl título del resultado |
| Pesos | 400/500/600/700 | Cuerpo / etiquetas / títulos de sección / avisos |
| Interlineado | 1.25 títulos · 1.5 cuerpo | |
Reglas: nada por debajo de 12 px; etiquetas anatómicas del visor ≥ 13 px; sin MAYÚSCULAS sostenidas salvo siglas; números clínicos (MRC, ROT) en peso 600.

### 2.2 Paleta
Semántica (claro / oscuro; valores exactos en el CSS):
| Rol | Claro | Oscuro | Uso |
|---|---|---|---|
| `--nl-bg` / `--nl-surface` / `--nl-surface-2` | #f4f6f9 / #fff / #eaeef3 | #0c1118 / #141b24 / #1c2531 | Fondo, tarjetas, campos |
| `--nl-text` / `--nl-text-muted` | #101c28 / #4b5c6e | #e9eef4 / #a5b3c3 | Texto |
| `--nl-primary` | #0f6c80 (teal) | #4cc3dc | Acción principal («Localizar», «Confirmar») |
| `--nl-focus` | #1d6fe0 | #7fb0ff | Anillo de foco 3 px |

**Estados de hallazgo** (formulario; detalle en §6): `--nl-state-{unexplored|normal|abnormal-mild|abnormal|unconfirmed}-{bg|border|fg}`.

**Colores por sistema anatómico** (reposo; el visor usa los mismos valores base):
| Sistema | Token | Valor | Nota |
|---|---|---|---|
| Corteza | `--nl-sys-cortex` | #d8cdc4 | = `BASE_COLOR` del visor |
| Núcleos profundos / sust. blanca / cerebelo | `--nl-sys-deep` | #bdb3ab | = `deepBase` |
| Tronco | `--nl-sys-brainstem` | #c9b8a8 | |
| Médula | `--nl-sys-spinal` | #e7e2d6 | |
| Nervios (craneales y periféricos) | `--nl-sys-nerves` | #e6c36a | amarillo nervio |
| Vasos: arterias / venas | `--nl-sys-vessels-art` #c0392b · `--nl-sys-vessels-ven` #3b6fb6 | | genérico apagado `--nl-sys-vessels` #a8524b (= `vascBase`) |
| Territorios vasculares | `--nl-sys-territory` | #8fb7a8 | tinte translúcido |
| Lesión | `--nl-lesion-*` | Okabe-Ito | color por **tipo** (abajo) |

**Tipo de lesión** (idéntico a `LESION_COLORS`): isquémica #0072B2 · hemorrágica #D55E00 · compresiva #E69F00 · neoplásica #CC79A7 · desmielinizante #009E73 · inflamatoria/infecciosa #F0E442 · degenerativa #56B4E9 · traumática #882255 · malformación vascular #AA4499 · no especificada gris.
**Rol de la región** (mezcla con el color base, `ROLE_MIX`): lesión 100 % · vía implicada 70 % · candidata 55 % · respetada 25 %.
Reglas del visor: el único color saturado en pantalla es el de la lesión; el resto del atlas va en tonos neutros del sistema. **Se elimina el tinte aleatorio por parcela** (`hashTint`, `Neuro3DViewer.tsx:37-40`), que compite con los colores de lesión.

### 2.3 Espaciado, radios, sombras, tamaños
- Espaciado base 4 px: `--nl-space-1…7` = 4, 8, 12, 16, 24, 32, 48.
- Radios: `sm` 6 · `md` 10 (campos, botones) · `lg` 16 (tarjetas) · `xl` 24 (hoja inferior) · `pill`.
- Sombras: `--nl-shadow-1` (tarjeta), `-2` (menús, controles flotantes), `-3` (modales), `-sheet` (hoja inferior).
- Táctil: `--nl-hit` 44 px mínimo; `--nl-hit-dense` 36 px solo escritorio con puntero fino.
- Layout: `--nl-header-h` 56 · `--nl-actionbar-h` 72 · `--nl-side-panel-w` 420 · `--nl-viewer-h-mobile` 46dvh · safe-areas `--nl-safe-top/bottom`.
- Breakpoints: **móvil < 720 px · tablet 720–1099 · escritorio ≥ 1100**. (La demo actual solo tiene 700 px.)

## 3. Iconografía
- Un único set de trazo (24 px, 1.75 px de trazo, esquinas redondeadas): recomendado **Lucide** (MIT). Nada de emojis como iconos de UI (03 usa 🎤📷✍ solo en los wireframes: sustituir por iconos `mic`, `camera`, `pencil-line`).
- Origen del dato: `mic` (voz), `camera` (foto), `pencil-line` (manual). Estados: `circle-dashed` (no explorado), `check` (normal), `triangle-alert` (alterado), `circle-help` (sin confirmar), `info` (información).
- Visor: `rotate-3d`, `layers`, `eye`/`eye-off`, `focus` (aislar), `ghost` (transparencia), `home` (restablecer vista), `locate-fixed` (centrar lesión).
- Lateralidad: se usa texto **D / I**, no flechas.
- Tamaños: 20 px en controles densos, 24 px por defecto; el área táctil sigue siendo 44 px.

## 4. Layout general
### 4.1 Móvil (< 720 px) — acordeón por sistemas
```
┌───────────────────────┐ header 56: ← Examen · Paciente (opc.) · ⋯
│ Origen: [Voz][Foto][Manual]  (solo al inicio)
├───────────────────────┤
│ ▾ Estado mental y habla   3/6 │  ← acordeón por sistema,
│   [campos del sistema]        │    contador «explorados/total»
│ ▸ Pares craneales         0/12│    una sección abierta a la vez
│ ▸ Motor                   8/10│    (las demás plegadas con contador)
│ ▸ Reflejos                5/6 │
│ ▸ Sensibilidad · Coordinación │
│   · Marcha · Meníngeos        │
├───────────────────────┤
│ ▓▓▓▓▓░░ 24 de 58 ítems        │ barra fija (--nl-actionbar-h)
│ [        Localizar        ]   │ botón fijo, siempre visible
└───────────────────────┘
```
- Contador de progreso por sección = ítems con valor (normal o alterado, confirmados) / ítems por defecto de la sección. Los «sin confirmar» cuentan aparte (insignia azul `circle-help` en la cabecera: «2 por confirmar»).
- El botón fijo **«Localizar»** (primario, ancho completo, 48 px) está siempre visible sobre la safe-area. Si hay ítems sin confirmar: sigue activo pero abre «Revisar y confirmar» (§7) en vez de enviar; deshabilitado solo si no hay ningún hallazgo (texto de ayuda: «Añade al menos un hallazgo»).
- **Resultado (móvil):** pantalla propia: visor arriba (`--nl-viewer-h-mobile`), debajo **hoja** arrastrable con 3 alturas (mínima: lesión + tipo; media: territorio + razonamiento resumido; completa: hipótesis alternativas). Botón «← Editar examen».

### 4.2 Escritorio (≥ 1100 px) — dos columnas + panel
```
┌──────────────────────────────────────────────────────────────┐ header 56
│ Examen neurológico                         [Voz][Foto]  [Localizar] │
├───────────────────────────────┬──────────────────────────────┤
│  Columna A (formulario)       │  Panel derecho (420 px)      │
│  Estado mental · Pares        │  ┌ Resultado ─────────────┐  │
│  craneales · Motor …          │  │ Visor 3D (≈ 50 % alto) │  │
│                               │  │ barra de capas/vistas  │  │
│  Columna B (formulario)       │  ├────────────────────────┤  │
│  Reflejos · Sensibilidad ·    │  │ Lesión · tipo · territorio│ │
│  Coordinación · Marcha …      │  │ Razonamiento           │  │
│                               │  └────────────────────────┘  │
└───────────────────────────────┴──────────────────────────────┘
```
- Formulario en **2 columnas** (A: cerebro y pares; B: motor, reflejos, sensibilidad, coordinación) con secciones siempre visibles (sin acordeón) y contador en el título de cada sección. Ancho máximo 1280 px.
- **Panel derecho** (sticky): antes de localizar muestra el visor vacío con el atlas completo y la ayuda «Completa el examen y pulsa Localizar». Tras localizar muestra el resultado. Durante «Revisar y confirmar» el panel se sustituye por la lista de revisión (§7).
- Tablet (720–1099): formulario a una columna ancha + panel de resultado como hoja lateral plegable; el visor a pantalla completa en modo «Ver en 3D».
- Visor a pantalla completa (todos los tamaños): botón `maximize`; los controles se mantienen y el panel de resultado pasa a hoja/cajón.

## 5. Componentes clave
| Componente | Descripción | Notas |
|---|---|---|
| `AppHeader` | Título de pantalla, acciones (⋯) | Altura 56; sticky. El aviso de prototipo **no** va aquí (§10.1) |
| `SectionAccordion` | Cabecera (título, contador N/M, insignia «por confirmar») + cuerpo | Móvil; en escritorio es `SectionCard` sin plegar |
| `FindingRow` | Etiqueta del hallazgo + control + estado + origen | Ver §6; mínimo 56 px de alto |
| `SegmentedControl` | Selección única de pocas opciones | §6.1, §6.2 |
| `Chip` / `ChipGroup` | Lado D/I/Bilateral, origen, filtros | §6.3 |
| `MoreDisclosure` | «Más» plegable por sección | Controles poco frecuentes (03 §1) |
| `ActionBar` | Barra fija inferior con progreso + «Localizar» | Móvil |
| `ReviewSheet` / `ReviewPanel` | Revisar y confirmar | §7 |
| `ResultCard` | Lesión, tipo, territorio, razonamiento | §9 |
| `ViewerToolbar` / `LayerPanel` / `ViewPresets` | Controles del visor | §8 |
| `Toast` / `InlineNotice` | Mensajes | §10 |
| `EmptyState` | Estados vacíos | §10 |
Estados interactivos comunes: reposo, hover (solo puntero fino), pulsado, foco (anillo `--nl-focus` 3 px, offset 2), deshabilitado (opacidad .5 + `aria-disabled`), error (borde `--nl-state-abnormal-border` + mensaje).

## 6. Componentes de formulario
### 6.1 Estados visuales de un hallazgo
Cada `FindingRow` está siempre en uno de **cuatro estados** (más un matiz de gravedad). Nunca solo color: icono + texto corto + borde.
| Estado | Aspecto | Tokens | Icono · texto | Se envía al motor |
|---|---|---|---|---|
| **No explorado** | Neutro, gris, **contorno discontinuo**, fondo transparente | `--nl-state-unexplored-*` | `circle-dashed` · «No explorado» | No (campo omitido) |
| **Normal** | Verde suave, borde continuo | `--nl-state-normal-*` | `check` · «Normal» | Sí (valor explícito) |
| **Alterado** | Ámbar (leve/parcial) o rojo clínico (marcado/ausente), borde continuo más grueso (2 px) | `--nl-state-abnormal-mild-*` / `--nl-state-abnormal-*` | `triangle-alert` · valor («MRC 3», «Disminuido») | Sí |
| **Sin confirmar** | Azul, **borde discontinuo** + icono, fondo azul tenue | `--nl-state-unconfirmed-*` | `circle-help` · «Sin confirmar» + chip de origen (`mic`/`camera`/«atajo») | **No hasta confirmar** |
- El ámbar/rojo expresa solo la **intensidad visual** de la desviación respecto a lo esperable; la asignación (p. ej. MRC 4 = ámbar, ≤ 3 = rojo; ROT 1+ = ámbar, 0 o 4+ = rojo) la valida MedBot (§12).
- Un ítem «sin confirmar» conserva debajo su valor propuesto y, al tocarlo, se confirma o se edita (pasa a normal/alterado). Los atajos «Normal en todo el sistema» y «Todo 5» dejan los ítems en **sin confirmar** (03 §5).
- Fila: `[icono de estado] Etiqueta (peso 500) ········ [control]` + línea secundaria opcional (texto original / aviso) en `--nl-text-muted` 14 px. Menú de la fila (⋯): «Marcar como no explorado» (borra el valor).

### 6.2 Selectores segmentados
**MRC (fuerza 0–5).** Fila de 6 segmentos `0 1 2 3 4 5` (≥ 44 × 44 px; en < 360 px de ancho se reparten el 100 %). Debajo, plegado en «Más», una segunda fila de subgrados `2+ 3- 3+ 4- 4+ 5-` (03 §5.3: se envía el string tal cual, **la UI no redondea**; MedBot desaconsejó `2+/3+`, pendiente §12). Un seleccionado = relleno del color del estado resultante (5 = normal verde; 4 = ámbar; ≤ 3 = rojo) con el número en blanco/oscuro según contraste. Tocar el seleccionado de nuevo lo devuelve a «No explorado». Etiqueta de ayuda al pulsar: «4 · movimiento contra resistencia moderada» (texto validado por MedBot).
Pares D/I: dos segmentados apilados con etiqueta de lado a la izquierda («D», «I»), en este orden fijo (D arriba, convención de la UI; el JSON usa L/R).
**Reflejos (ROT 0–4+).** Segmentos `0 1+ 2+ 3+ 4+` (03 §5.4: strings `"0"|"1+"|"2+"|"3+"|"4+"`). `2+` marcado como «normal» (verde). Aviso al elegir 4+: línea «¿Clonus?» con acceso a `Más → Clonus` (no se activa solo). Un `+` suelto o «exaltados» procedentes de voz/foto no preseleccionan: el segmentado queda vacío con la nota ámbar «Elige 3+ o 4+» y el ítem en **sin confirmar**.
**Plantar:** segmentado `Flexor | Extensor | Mudo | Equívoco | No obtenible` (en móvil, scroll horizontal con indicador o 2 filas; nunca recortar).
**Otros enumerados** con ≤ 4 opciones (normal/disminuido/ausente, presente/ausente) usan el mismo componente; con más de 4, lista modal (hoja inferior en móvil).

### 6.3 Chips de lateralidad y otros
- Chips compactos `D` · `I` · `Bilateral` (selección múltiple; `Bilateral` equivale a marcar D+I y se muestra activo cuando ambos lo están). Si el hallazgo admite línea media (p. ej. Weber), se añade el chip `Línea media` (`side.midline`). Altura 44 px (36 en escritorio), radio `pill`, texto 14/600. Seleccionado: borde y texto `--nl-primary`, fondo `color-mix(--nl-primary 14 %, surface)`.
- El contrato (0.2.1) envía el lado como enum `side` ∈ `{L, R, bilateral, midline}`. **La UI nunca muestra el código** (`L`, `R`, `bilateral`, `midline`): siempre el texto localizado del diccionario (`side.*`, §11.3). En chips de formulario: `D` / `I` / `Bilateral` / `Línea media`. En frases y razonamiento: «derecho», «izquierdo», «bilateral», «en la línea media» (y las formas acordadas: «derecha», «izquierda»).
- Lateralidad en dirección (desviación de la lengua, mirada…): chips con la **etiqueta del destino** «Hacia D» / «Hacia I» (`side.toward.R` / `side.toward.L`; 03 §1) para no confundir lado corporal con dirección.
- Chip de origen (solo lectura): `mic` Voz · `camera` Foto · `pencil-line` Manual · «Atajo».

### 6.4 Resto
- Campos de texto/número: 48 px de alto, 16 px de fuente, radio `md`, etiqueta siempre visible (no solo placeholder), unidad a la derecha.
- Interruptor «Presente / Ausente» en vez de casillas para signos clínicos.
- Botones: primario (relleno `--nl-primary`), secundario (contorno), terciario (texto), destructivo (solo «Descartar», texto rojo). Alto 48 móvil / 40 escritorio. Un solo primario por pantalla.

## 7. Revisar y confirmar (tras voz o foto)
Bloque obligatorio entre la extracción y el formulario final (03 §3 y §4). **Nada entra al motor hasta confirmarse.**
- **Móvil:** *hoja inferior* (alturas 50 % / 92 %), sobre la pantalla del formulario, con fondo atenuado (`--nl-overlay`). **Escritorio:** *panel lateral* derecho de 420 px (sustituye al panel de resultado mientras dura la revisión).
- Cabecera: título «Revisar y confirmar», subtítulo «N hallazgos extraídos · M por revisar», chip de origen.
- **Lista de hallazgos extraídos**, todos en estado **«sin confirmar»** (azul, discontinuo, `circle-help`). Cada fila:
  - Etiqueta clínica («Flexión de codo D») y valor propuesto, **editable inline** (el mismo segmentado/chip de §6, sin salir de la hoja).
  - Si es ambiguo («exaltados», `+`): sin preselección y fila resaltada en ámbar «A revisar»; bloquea «Confirmar todo» (03 §6.2).
  - Texto original de origen **plegado** bajo la fila («Ver texto original» → cita de la transcripción/OCR con el fragmento resaltado; para foto, miniatura recortada). Plegado por defecto para no ensuciar.
  - Acciones por fila: **«Confirmar»** (primario pequeño, `check`) y **«Descartar»** (terciario, `x`). Confirmar → pasa a *normal/alterado* y el hallazgo vuela a su sección del formulario (animación 200 ms). Descartar → fila tachada con «Deshacer» durante 5 s; el campo queda **no explorado**.
- Pie fijo: **«Confirmar todo»** (primario; solo se activa si no quedan filas ambiguas; si las hay muestra «Revisa 2 hallazgos») y «Seguir en el formulario» (secundario: cierra la hoja dejando los ítems «sin confirmar» en el formulario).
- Conflictos entre vías (03 §2): la fila muestra ambos valores como dos opciones obligatorias («Voz: 4 · Foto: 5») hasta elegir.
- Después de confirmar queda la **confirmación final** del examen (03 §6: resumen por sistema + omitidos). «Localizar» siempre pasa por ahí; la hoja de este apartado no sustituye a esa comprobación.

## 8. Navegación del visor 3D
Objetivo: fluido e intuitivo para un médico, también táctil (brief, listón de la demo).
### 8.1 Gestos y atajos
| Acción | Táctil | Ratón / teclado |
|---|---|---|
| Rotar | Arrastrar con 1 dedo | Arrastrar botón izquierdo |
| Zoom | Pellizco con 2 dedos | Rueda / `+` `−` |
| Desplazar | Arrastrar con 2 dedos | Botón derecho / `Mayús`+arrastrar |
| Identificar estructura | Toque corto → etiqueta fija 3 s | Hover → etiqueta; clic → fija |
| Centrar en la lesión | Doble toque | Doble clic / botón `locate-fixed` |
| Restablecer vista | Botón `home` | Tecla `0` |
Reglas: zoom con límites (no atravesar el modelo ni perderlo de vista); rotación con inercia suave (hoy `enableDamping={false}`, `Neuro3DViewer.tsx:192`); el gesto de página (scroll) no debe quedar atrapado: en móvil el visor deja pasar el scroll vertical con 1 dedo fuera del modo «Explorar» a pantalla completa (`touch-action: pan-y` en el contenedor hasta activar el visor). Una pista de gestos de 3 s al primer uso («Arrastra para rotar · pellizca para acercar»), descartable y recordada.
### 8.2 Capas por sistema
Panel «Capas» (botón `layers`; popover en escritorio, hoja en móvil) con interruptores `eye`:
Corteza · Núcleos profundos y cerebelo · Tronco y pares craneales · Médula espinal · Vasos (arterias/venas) · Territorios vasculares · Nervios periféricos. Cada fila lleva muestra de color del sistema (§2.2) y control de opacidad (slider 0–100 en «Más»). Las capas sin malla **no se listan** (no «no disponible»). Por defecto: sistema de la lesión + corteza translúcida si la lesión es profunda.
### 8.3 Aislar y transparencia
- **Aislar** (`focus`): oculta el resto salvo la región tocada/lesión; segundo toque restaura.
- **Contexto / transparencia** (`ghost`): control de 3 niveles (Sólido · Translúcido · Contorno) que atenúa los sistemas no implicados (`--nl-viewer-dim`).
- Auto-transparencia de la corteza al resaltar estructuras profundas (tronco, núcleos, vasos), con interruptor para desactivarla.
### 8.4 Vistas predefinidas
Barra de chips (`ViewPresets`): **Lateral izq. · Lateral der. · Superior · Inferior · Anterior · Posterior · Sagital medio · Corte axial** (los cortes son opcionales en v1). La vista inicial al mostrar un resultado es la sugerida por el motor (`camera_hint`). Transición de cámara 320 ms (`--nl-dur-slow`).
### 8.5 Etiquetas legibles en español
- Siempre nombres de `registry.json` (`name_es`), jamás el ID. Si falta nombre: **no mostrar etiqueta** (hoy `registry.ts:22` devuelve el ID como fallback).
- Chip de etiqueta: fondo `--nl-viewer-label-bg`, texto 13–14 px/500, radio `sm`, borde `--nl-viewer-label-border`, línea guía a la estructura; contraste AA sobre cualquier fondo. Lateralidad abreviada «der./izq.» como en el registro.
- Máx. 3 etiquetas fijas simultáneas (lesión + 2); el resto bajo demanda. Orientación del paciente visible (cubo/brújula D–I, A–P, S–I) en una esquina.
- Leyenda: solo tipos de lesión presentes, con nombre clínico («Isquémica») y rol en lenguaje de médico («Lesión», «Posible afectación», «Vía implicada», «Respetada»). Fin de «candidata (atenuado)».
### 8.6 Posición de controles
- **Móvil:** barra flotante inferior del visor con 4 botones de 44 px (Capas · Vistas · Aislar · Restablecer); leyenda arriba a la izquierda, colapsable; orientación arriba a la derecha.
- **Escritorio:** barra vertical a la izquierda del visor + vistas predefinidas en la parte inferior central.
- Estados de carga: esqueleto del cerebro con texto «Preparando el atlas…» (no «Cargando atlas…» sin contexto); error de carga en §10.

## 9. Presentación del resultado
Orden fijo (de lo más importante a lo secundario):
1. **Título clínico**, 22 px/600: localización en una frase: «Lesión cortical frontoparietal izquierda» (no «ctx.l.precentral»).
2. **Resumen en 3 datos** (`ResultCard`): **Localización** (estructura + lado) · **Tipo probable** (chip con color de lesión: «Isquémica») · **Territorio vascular** («ACM izquierda, división superior»).
3. **Razonamiento en lenguaje clínico**: lista de 3–5 pasos numerados, cada uno una frase con hallazgo → inferencia («Hemiparesia braquiofacial derecha → afectación de la vía corticoespinal izquierda»). Los hallazgos citados enlazan a su ítem del formulario. Se re-renderiza desde `template_id`+`params` (contrato 0.2.1): si `params` trae `side`, se localiza con `side.*` y **nunca** se interpola el código crudo. Siglas ya aceptadas (ACM, ROT, MRC); sin `h1`, `score`, `rule_id`.
4. **Otras posibilidades** (plegado): hipótesis alternativas con etiqueta graduada: «Más compatible», «Posible», «Menos probable». Nunca porcentajes crudos; si el motor da un score, se traduce a la escala. Cada una con «Qué no encaja» («No explica: …») en una línea.
5. **Qué falta explorar** (opcional, plegado): hallazgos que afinarían la localización.
6. **Pie de prototipo** al final del bloque de resultado (§10.1), no en la cabecera ni en una franja fija.
Interacción: tocar una hipótesis cambia lo mostrado en el visor; tocar una estructura en el visor resalta los pasos del razonamiento que la mencionan.
Estados: *sin resultado concluyente* («No se puede localizar con los hallazgos actuales. Añade o confirma más hallazgos.»), *resultado con baja confianza* (aviso ámbar «Pocos hallazgos: la localización es orientativa»).

## 10. Reglas de copy (lenguaje de médico)
- Español de España, tuteo profesional («Añade…»), frases cortas, voz activa, sin signos de exclamación, sin humor, sin jerga de software.
- Usa términos de la práctica clínica: «Localizar», «Hallazgos», «Exploración», «No explorado», «Sin confirmar». Evita: «input», «payload», «parsear», «API», «capa», «fallback», «ID», «error 500».
- Lateralidad: nunca el enum crudo. En prosa, «derecho»/«izquierdo»/«bilateral»/«en la línea media»; en etiquetas anatómicas, «der.»/«izq.»; en chips, D/I. Anatomía con nombre completo y acentos («Núcleo motor del trigémino (V) der.»).
- Un mensaje = qué pasa + qué puede hacer el médico. Nunca culpar al usuario ni mostrar causa técnica.
### Plantillas
| Situación | Texto |
|---|---|
| Vacío: sin hallazgos | «Aún no hay hallazgos. Empieza por voz, foto o manualmente.» |
| Vacío: sin resultado | «Completa el examen y pulsa Localizar.» |
| Revisión pendiente | «Tienes 3 hallazgos por confirmar antes de localizar.» |
| Ambiguo | «“Reflejos exaltados”: indica si son 3+ o 4+.» |
| Sin localización | «Los hallazgos actuales no permiten localizar la lesión. Añade más datos de la exploración.» |
| Baja confianza | «Pocos hallazgos: la localización es orientativa.» |
| Estructura sin modelo 3D | (no se muestra nada: se resalta la estructura contenedora y, si hace falta, «Se muestra la protuberancia; la estructura exacta no está modelada.» en el panel de resultado, no en el visor) |
| Atlas no carga | «No se ha podido cargar el atlas 3D. Comprueba la conexión e inténtalo de nuevo.» + [Reintentar] |
| Sin conexión (si aplica) | «Sin conexión. Los datos del examen se conservan en este dispositivo.» |
| Micrófono denegado | «No tenemos acceso al micrófono. Actívalo en los ajustes del navegador o rellena el examen manualmente.» |
| OCR baja confianza | «No se lee bien este texto. Revísalo o corrígelo antes de continuar.» |
| Fallo del motor | «No se ha podido calcular la localización. Tus datos no se han perdido; inténtalo de nuevo.» |
| Cargando | «Preparando el atlas…» · «Localizando…» |
| Éxito discreto | «Hallazgo confirmado» (toast 2 s) |
Estados de error: `InlineNotice` (icono + texto + acción) junto al elemento afectado; `Toast` solo para confirmaciones breves. Los detalles técnicos van a la consola de desarrollo, nunca a pantalla.
### 10.1 Pie de prototipo (decisión VP, 2026-11-28)
**Sin franja fija** (se elimina el banner rojo de la demo actual). El aviso va como **pie discreto al final del resultado** (`ResultCard`), en `--nl-text-muted`, 12 px, sin color de alarma ni mayúsculas sostenidas. Texto exacto, no parafrasear:

> Herramienta de apoyo en fase de prototipo; no sustituye el juicio clínico

Clave i18n: `result.disclaimer`. En pantallas sin resultado (formulario, revisión) el pie no se muestra.

## 11. Notas de implementación
1. Importar `ui/src/styles/tokens.css` una vez en la raíz de la app; el visor (`viewer3d`) debe consumir los mismos tokens (copiar o compartir vía paquete) en lugar de `app.css`.
2. `styles.ts` mantiene los colores en JS por necesidad (Three.js); un test sencillo puede comprobar que coinciden con los `--nl-lesion-*` y `--nl-sys-*`.
3. i18n (decisión VP, 2026-11-28): la **demo va solo en español**, pero **todo el copy** (UI, plantillas del §10, tipos de lesión, capas, lados, pie de prototipo) vive en un diccionario. Así se puede añadir EN más tarde sin tocar componentes. No hay cadenas literales en el JSX. No concatenar fragmentos de frase; sí interpolar parámetros (`{count}`, `{name}`, `{side}` ya localizado).
4. Lo que la demo debe ocultar o cambiar está en `docs/04b-demo-cleanup.md`.

### 11.3 Diccionario i18n y estructura de claves
Archivos propuestos (NeuroUI implementa):

```
ui/src/i18n/es.json    # único locale cargado en la demo
ui/src/i18n/en.json    # mismo árbol de claves; se rellena después, no se carga aún
ui/src/i18n/index.ts   # t(key, params?) — resuelve por notación de puntos
```

Claves en notación de puntos, agrupadas por dominio. El valor de `side` del contrato se traduce **solo** por estas claves, nunca se pinta tal cual.

| Prefijo | Uso | Ejemplos (es) |
|---|---|---|
| `common.action.*` | Acciones reutilizables | `localize` «Localizar» · `confirm` «Confirmar» · `discard` «Descartar» · `confirmAll` «Confirmar todo» · `retry` «Reintentar» |
| `common.origin.*` | Origen del hallazgo | `voice` «Voz» · `photo` «Foto» · `form` «Manual» · `shortcut` «Atajo» |
| `finding.state.*` | Estados de §6.1 | `unexplored` «No explorado» · `normal` «Normal» · `abnormal` «Alterado» · `unconfirmed` «Sin confirmar» |
| `side.*` | Enum `side` ∈ `{L,R,bilateral,midline}` (contrato 0.2.1) | ver tabla siguiente |
| `exam.section.*` | Títulos de sistema del formulario | `mental` · `cranial` · `motor` · `reflexes` · … |
| `result.*` | Bloque de resultado | `disclaimer` (texto exacto del §10.1) · `location` · `type` · `territory` · `confidence.low` |
| `lesion.type.*` | Tipo de lesión | `ischemic` «Isquémica» · … (pendiente MedBot, §12) |
| `lesion.role.*` | Rol en el visor/leyenda | `lesion` «Lesión» · `candidate` «Posible afectación» · `pathway` «Vía implicada» · `spared` «Respetada» |
| `viewer.layer.*` / `viewer.view.*` / `viewer.gesture.*` | Capas, vistas, pista de gestos | `layer.cortex` «Corteza» · `view.lateralL` «Lateral izq.» (nombres de capa, pendiente MedBot) |
| `copy.empty.*` / `copy.error.*` / `copy.loading.*` / `copy.success.*` | Plantillas del §10 | `copy.empty.findings` · `copy.error.atlas` · `copy.loading.atlas` |
| `reasoning.<template_id>` | Plantillas del razonamiento (re-render desde `template_id`+`params`) | el `{side}` de `params` se sustituye **después** de `t('side.'+value)`; redacción pendiente MedBot |

**Localización de `side`** (obligatoria; la UI no muestra `L`/`R`/`bilateral`/`midline`):

| Clave | es |
|---|---|
| `side.L` | izquierdo |
| `side.R` | derecho |
| `side.bilateral` | bilateral |
| `side.midline` | en la línea media |
| `side.L.adj.m` / `side.L.adj.f` | izquierdo / izquierda |
| `side.R.adj.m` / `side.R.adj.f` | derecho / derecha |
| `side.L.short` / `side.R.short` | I / D (chips de formulario) |
| `side.L.abbr` / `side.R.abbr` | izq. / der. (etiquetas anatómicas) |
| `side.midline.short` | Línea media |
| `side.toward.L` / `side.toward.R` | Hacia I / Hacia D |

Regla: `t('side.' + params.side)` o la variante (`adj`, `short`, `abbr`, `toward`) según el contexto. Si llega un valor desconocido, no se pinta el código: se omite el lado y se registra en consola de desarrollo.

## 12. Terminología pendiente de MedBot
Decisión VP (2026-11-28): NeuroDesign pasa esta lista a MedBot y **se cierra entre ambos** (no vuelve a VP). Hasta que MedBot valide, las cadenas de §10 y `lesion.*` / `viewer.layer.*` se publican como propuesta y se marcan en el diccionario con el comentario `_pending: medbot`. No se dan por definitivas en la UI de la demo.

Pendiente de validar:
- Mapa gravedad-color para MRC y ROT (qué valores son ámbar y cuáles rojo).
- Textos de ayuda de cada grado MRC y de la escala de reflejos.
- Redacción de las plantillas del razonamiento (`reasoning.<template_id>`) y escala graduada de hipótesis («Más compatible / Posible / Menos probable»).
- Nombres de capas, vistas y tipos de lesión en español clínico (p. ej. «Inflamatoria/infecciosa», «Malformación vascular»).
- Nombres cortos para etiquetas flotantes del visor frente al nombre completo del registro.
- Textos de cada hallazgo en «Revisar y confirmar».
- Subgrados MRC `2+/3+` (03 §10; ver `docs/medical-review.md`).
- Formas de `side.*` en contexto clínico (p. ej. si «en la línea media» es la forma preferida para Weber y para estructuras impares).
