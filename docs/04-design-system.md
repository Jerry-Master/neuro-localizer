# 04 — Sistema de diseño (NeuroDesign) · v0.2

Estado: v0.2. Decisiones de VP (2026-11-28) + **terminología cerrada con MedBot** (2026-11-28). Tablas completas, plantillas T01–T18, colores de escala y umbrales ⚑: `docs/medical-review.md`, sección «04-design-system.md — terminología MedBot» (no se duplican aquí). **Pendiente de validación por neurólogo antes de uso con pacientes.** Tokens en `ui/src/styles/tokens.css`. Alineado con `docs/00-project-brief.md`, `docs/03-ui-spec.md` (v0.3), `docs/decisions.md` (contrato 0.2.1, enum `side`) y `viewer3d/src/viewer/styles.ts`.
Idioma de la demo: **solo español clínico**. Todo el copy vive en un diccionario i18n (§11.3) para añadir EN más tarde sin tocar componentes. Limpieza de la demo: `docs/04b-demo-cleanup.md`.

## 1. Principios
1. **Clínico.** Parece una herramienta de consulta, no un panel de desarrollo. Vocabulario y abreviaturas de neurología (D/I, MRC, ROT, ACM), nunca nombres de campos del JSON.
2. **Limpio, sin ruido técnico.** Prohibido en pantalla: IDs de atlas (`ctx.l.precentral`), `fallback`, «capa no disponible», estados de API, JSON, nombres de roles/enums en inglés (`lesion`, `candidate`), botones de depuración, textos «prueba»/«ejemplo ilustrativo, sin validar por MedBot» (ver §10.1 para el aviso legítimo).
3. **Omitido ≠ normal** (03 §1). El diseño distingue visualmente *no explorado*, *normal*, *alterado* y *sin confirmar*; nunca un valor por defecto que parezca «normal».
4. **Nada entra al motor sin confirmar** (03 §1, §6). Lo que viene de voz/foto siempre se ve como «sin confirmar» hasta que el médico actúa.
5. **Un dedo, una mano.** Pensado para móvil junto a la cama del paciente: objetivos ≥ 44 px, controles frecuentes al alcance del pulgar, lo poco frecuente plegado en «Más».
6. **Accesible.** Contraste AA, nunca solo color (siempre icono + texto), paleta apta para daltonismo, foco visible, `prefers-reduced-motion`.
7. **Honesto con la incertidumbre.** Hipótesis ordenadas con una sola raíz: «Más compatible / También compatible / Menos compatible» (peso relativo, no probabilidad ni diagnóstico). Sin porcentajes ni falsa precisión.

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
| Sustancia blanca | `--nl-sys-white` | #cfc6bb | |
| Núcleos profundos | `--nl-sys-deep` | #bdb3ab | = `deepBase` del visor |
| Cerebelo | `--nl-sys-cerebellum` | #c4b5a4 | |
| Tronco del encéfalo | `--nl-sys-brainstem` | #c9b8a8 | |
| Médula espinal | `--nl-sys-spinal` | #e7e2d6 | |
| Pares craneales / raíces, plexos y nervios | `--nl-sys-nerves` | #e6c36a | amarillo nervio |
| Arterias | `--nl-sys-vessels-art` | #c0392b | genérico apagado `--nl-sys-vessels` #a8524b (= `vascBase`). **No hay venas** en el atlas: no usar `--nl-sys-vessels-ven` en la UI. |
| Territorios arteriales | `--nl-sys-territory` | #8fb7a8 | tinte translúcido |
| Lesión (sin tipo indicado) | `--nl-lesion-default` | #c2185b | color único de resaltado; **no** reutiliza el de un tipo (MedBot §3.2) |

**Naturaleza de la lesión** (opcional, la indica el médico; no la infiere el motor). Tokens `--nl-lesion-*` (Okabe-Ito, con ajustes de contraste). Lista clínica (MedBot §3.2): Vascular isquémica #0072B2 · Vascular hemorrágica #D55E00 · Malformación vascular #AA4499 (grupo Vascular) · Tumoral #CC79A7 (antes «Neoplásica») · Desmielinizante #009E73 · Inflamatoria (no infecciosa) #A67C00 (el amarillo #F0E442 no contrastaba) · Infecciosa #8C4B12 (separada) · Traumática #882255 · Compresiva (extrínseca) #E69F00 · Degenerativa #56B4E9 · Metabólico-tóxica #1B7F6A · Hereditaria #332288. «No indicada» no tiene color de tipo: se usa `--nl-lesion-default` y **no hay leyenda**.
**Rol de la región** (mezcla con el color base, `ROLE_MIX`; etiquetas en §8.5): localización más compatible 100 % · vía implicada 70 % · posible afectación 55 % · sin signos de afectación 25 %.
Reglas del visor: el único color saturado en pantalla es el de la lesión; el resto del atlas va en tonos neutros del sistema. **Se elimina el tinte aleatorio por parcela** (`hashTint`, `Neuro3DViewer.tsx:37-40`), que compite con el color de lesión.

### 2.3 Espaciado, radios, sombras, tamaños
- Espaciado base 4 px: `--nl-space-1…7` = 4, 8, 12, 16, 24, 32, 48.
- Radios: `sm` 6 · `md` 10 (campos, botones) · `lg` 16 (tarjetas) · `xl` 24 (hoja inferior) · `pill`.
- Sombras: `--nl-shadow-1` (tarjeta), `-2` (menús, controles flotantes), `-3` (modales), `-sheet` (hoja inferior).
- Táctil: `--nl-hit` 44 px mínimo; `--nl-hit-dense` 36 px solo escritorio con puntero fino.
- Layout: `--nl-header-h` 56 · `--nl-actionbar-h` 72 · `--nl-side-panel-w` 420 · `--nl-viewer-h-mobile` 46dvh · safe-areas `--nl-safe-top/bottom`.
- Breakpoints: **móvil < 720 px · tablet 720–1099 · escritorio ≥ 1100**. (La demo actual solo tiene 700 px.)

## 3. Iconografía
- Un único set de trazo (24 px, 1.75 px de trazo, esquinas redondeadas): recomendado **Lucide** (MIT). Nada de emojis como iconos de UI (03 usa 🎤📷✍ solo en los wireframes: sustituir por iconos `mic`, `camera`, `pencil-line`).
- Origen del dato: `mic` (voz), `camera` (foto), `pencil-line` (manual). Estados: `circle-dashed` (no explorado), `check` (normal), `triangle-alert` o `info` (ámbar), `octagon-alert` (rojo / marcado; distinto del ámbar por daltonismo), `circle-help` (sin confirmar), `info` (información), `arrow-left-right` (insignia de asimetría).
- Visor: `rotate-3d`, `layers` (icono del botón **«Estructuras»**; la etiqueta visible nunca dice «Capas»), `eye`/`eye-off`, `focus` (aislar), `ghost` (transparencia), `home` (restablecer vista), `locate-fixed` (centrar en la localización).
- Lateralidad: en chips y etiquetas 3D, texto **D / I** (no flechas). En frases, palabra completa (§6.3, §11.3).
- Tamaños: 20 px en controles densos, 24 px por defecto; el área táctil sigue siendo 44 px.

## 4. Layout general
### 4.1 Móvil (< 720 px) — acordeón por sistemas
```
┌───────────────────────┐ header 56: ← Exploración · Paciente (opc.) · ⋯
│ Origen: [Voz][Foto][Manual]  (solo al inicio)
├───────────────────────┤
│ ▾ Estado mental, lenguaje y habla  3/6 │  ← acordeón por sistema,
│   [campos del sistema]                 │    contador «explorados/total»
│ ▸ Pares craneales                  0/12│    una sección abierta a la vez
│ ▸ Fuerza y tono (motor)            8/10│
│ ▸ Reflejos                         5/6 │
│ ▸ Sensibilidad · Coordinación      ·   │
│   Marcha y equilibrio · Signos meníngeos│
├───────────────────────┤
│ ▓▓▓▓▓░░ 24 de 58 explorados       │ barra fija (--nl-actionbar-h)
│ [        Localizar            ]   │ botón fijo, siempre visible
└───────────────────────┘
```
- Contador de progreso por sección = hallazgos con valor (normal o alterado, confirmados) / hallazgos por defecto de la sección. Los «sin confirmar» cuentan aparte (insignia azul `circle-help` en la cabecera: «2 por confirmar»).
- El botón fijo **«Localizar»** (primario, ancho completo, 48 px) está siempre visible sobre la safe-area. Si hay hallazgos sin confirmar: sigue activo pero abre «Revisar y confirmar» (§7) en vez de enviar; deshabilitado solo si no hay ningún hallazgo (texto de ayuda: «Añade al menos un hallazgo»).
- **Resultado (móvil):** pantalla propia: visor arriba (`--nl-viewer-h-mobile`), debajo **hoja** arrastrable con 3 alturas (mínima: localización + territorio; media: razonamiento resumido + naturaleza si el médico la indicó; completa: hipótesis alternativas). Botón «← Editar exploración».

### 4.2 Escritorio (≥ 1100 px) — dos columnas + panel
```
┌──────────────────────────────────────────────────────────────┐ header 56
│ Exploración neurológica                    [Voz][Foto]  [Localizar] │
├───────────────────────────────┬──────────────────────────────┤
│  Columna A (formulario)       │  Panel derecho (420 px)      │
│  Estado mental, lenguaje y    │  ┌ Resultado ─────────────┐  │
│  habla · Pares craneales …    │  │ Visor 3D (≈ 50 % alto) │  │
│                               │  │ Estructuras / vistas   │  │
│  Columna B (formulario)       │  ├────────────────────────┤  │
│  Fuerza y tono · Reflejos ·   │  │ Localización · territorio│ │
│  Sensibilidad · Coordinación  │  │ Razonamiento           │  │
│  · Marcha y equilibrio …      │  └────────────────────────┘  │
└───────────────────────────────┴──────────────────────────────┘
```
- Formulario en **2 columnas** (A: estado mental, lenguaje y habla, pares craneales; B: fuerza y tono, reflejos, sensibilidad, coordinación, marcha) con secciones siempre visibles (sin acordeón) y contador en el título de cada sección. Ancho máximo 1280 px.
- **Panel derecho** (sticky): antes de localizar muestra el visor vacío con el atlas completo y la ayuda «Completa la exploración y pulsa Localizar.» Tras localizar muestra el resultado. Durante «Revisar y confirmar» el panel se sustituye por la lista de revisión (§7).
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
| `ResultCard` | Localización, territorio compatible, naturaleza (si se indicó), razonamiento | §9 |
| `ViewerToolbar` / `StructurePanel` / `ViewPresets` | Controles del visor (el panel se llama «Estructuras», no «Capas») | §8 |
| `Toast` / `InlineNotice` | Mensajes | §10 |
| `EmptyState` | Estados vacíos | §10 |
Estados interactivos comunes: reposo, hover (solo puntero fino), pulsado, foco (anillo `--nl-focus` 3 px, offset 2), deshabilitado (opacidad .5 + `aria-disabled`), error (borde `--nl-state-abnormal-border` + mensaje).

## 6. Componentes de formulario
### 6.1 Estados visuales de un hallazgo (rev. 2026-11-28: «normal por defecto», decisión VP + NeuroDesign)
Cada `FindingRow` está siempre en uno de **cuatro estados** (más un matiz de gravedad). Nunca solo color: icono + texto corto + borde.
| Estado | Aspecto | Tokens | Icono · texto | Se envía al motor |
|---|---|---|---|---|
| **No explorado** | Neutro, gris, **contorno discontinuo**, fondo transparente | `--nl-state-unexplored-*` | `circle-dashed` · «No explorado» | No (campo omitido) |
| **Normal** (por defecto o confirmado) | Verde suave, borde continuo | `--nl-state-normal-*` | `check` · «Normal» / «MRC 5» | Sí (valor explícito) |
| **Alterado** | Ámbar (leve/parcial) o rojo clínico (marcado/ausente), borde continuo más grueso (2 px) | `--nl-state-abnormal-mild-*` / `--nl-state-abnormal-*` | Ámbar: `triangle-alert` (o `info` en ROT 1+/3+) · valor («MRC 4», «1+ · Disminuido»). Rojo: `octagon-alert` · valor («MRC 3»). Nunca solo «Alterado» en ROT ámbar. | Sí |
| **Sin confirmar** | Azul, **borde discontinuo** + icono, fondo azul tenue | `--nl-state-unconfirmed-*` | `circle-help` · «Sin confirmar» + chip de origen (`mic`/`camera`/«atajo») | **No hasta confirmar** |
- **Normal por defecto.** Pares craneales, Fuerza y tono, Reflejos, Sensibilidad y Coordinación **arrancan en Normal** con sus campos visibles por defecto (sin «Más», sin campos condicionales). Se muestran como **Normal** (mismo aspecto que un normal explorado): el médico solo toca lo alterado. Estado mental, Marcha y equilibrio y las secciones plegadas (fatigabilidad, signos meníngeos, esfínteres) arrancan en **No explorado**.
- **Nunca normales por defecto** (MedBot/VP; `NOT_BY_DEFAULT` en `ui/src/model/defaults.ts`), arrancan en **No explorado**: fondo de ojo (`/cranial_nerves/II/fundus`), campos visuales (`/cranial_nerves/II/visual_fields/…`), cutáneo-plantar/Babinski (`/reflexes/plantar/…`), clonus (`/reflexes/clonus/…`), propiocepción y vibración (`/sensory/overall/proprioception`, `/vibration`), nivel sensitivo (`/sensory/level/…`, `level_convention`), silla de montar (`/sensory/patterns/saddle/…`) y esfínteres (`/sphincters/…`), marcha y Romberg (`/gait/…`; como no le queda ningún campo, Marcha y equilibrio sale de las secciones por defecto), reflejos superficiales/abdominales (`/reflexes/superficial/…`) y liberación frontal (`/reflexes/frontal_release/…`).
- **«Sustituye el normal por defecto».** Cuando un hallazgo alterado (por voz, foto, formulario o por coherencia de la modalidad sensitiva con un nivel/dermatoma) sustituye o contradice un valor por defecto, la fila y «Revisar y confirmar» muestran esa nota corta (ámbar, icono `info`). Volver a un valor normal la quita; descartar la propuesta de voz/foto restaura el normal por defecto. Nada cambia en silencio.
- **La salida distingue «normal por defecto» de «normal explorado».** Internamente cada valor lleva la marca `isDefault` (no tocado). En `meta.provenance` (exam 0.2.2) un valor por defecto no tocado viaja como `default`; uno que el médico tocó o confirmó, como `form`. En «Comprobar antes de localizar» hay **una sola casilla opcional** «Confirmo como normales las secciones no tocadas», con la lista de esas secciones; marcada, sus valores por defecto viajan como `form`; sin marcar, como `default`. **No bloquea** el envío. No hay toque de confirmación por sección.
- **Resumen de sección** (cabecera, una línea, siempre visible): «N confirmados · M por defecto» si todo es normal (se omite la parte que valga 0); si hay algo alterado, el primer hallazgo en frase clínica + «y N más» («Fuerza 3/5 en flexión de codo derecho»); si no hay nada, «No explorado · no se envía» (gris, borde discontinuo de la tarjeta). El resumen siempre deja claro qué se envía.
- **«No explorado» de un toque por sección** (botón secundario al abrirla): quita todo lo de la sección del envío; si había hallazgos alterados, pide confirmación. En una sección por defecto en No explorado aparece «Todo normal» para volver a los valores por defecto.
- **Menú de la fila (⋯): «Marcar como no explorado»** (borra el valor de los dos lados). Tocar de nuevo el valor seleccionado también lo devuelve a «No explorado».
- Voz y foto **no** heredan el «por defecto»: lo que llega por esas vías sustituye al valor por defecto sin conflicto, queda **sin confirmar** y pasa por «Revisar y confirmar» (§7).
- El ámbar/rojo expresa solo la **intensidad visual** de la desviación respecto a lo esperable, no gravedad ni diagnóstico (rojo ≠ urgencia). Mapa de valores: §6.2 y tablas de `docs/medical-review.md` §1 (cerrado con MedBot; umbrales ⚑).
- Un hallazgo «sin confirmar» conserva debajo su valor propuesto y, al tocarlo, se confirma o se edita (pasa a normal/alterado). El atajo «Todo normal en este apartado» de las secciones que **no** arrancan por defecto deja los hallazgos en **sin confirmar** (03 §5).
- Fila: `[icono de estado] Etiqueta (peso 500) ········ [control]` + línea secundaria opcional (texto original / aviso / valor del otro lado) en `--nl-text-muted` 14 px.

### 6.2 Selectores segmentados
Tablas de color, textos de ayuda (≤ 60 car.) y notas ⚑: `docs/medical-review.md` §1. No se copian aquí.

**MRC (fuerza 0–5).** Fila de 6 segmentos `0 1 2 3 4 5` (≥ 44 × 44 px; en < 360 px de ancho se reparten el 100 %). **Color:** solo el `5` es verde. `5-`, `4+`, `4` y `4-` en ámbar. Del `3+` al `0` (incluidos `3`, `3-`, `2+`, `2`, `1`) en rojo. Los **subgrados se aceptan** como valor crudo (03 §5.3: se envía el string tal cual, **la UI no redondea**). Subgrados **accesibles sin estorbar**: con la base 1–4 seleccionada aparecen debajo los modificadores **− / + solo donde existen**; con la base 5 (normal) quedan tras un botón «±» de 44 px: base 2 → solo `+`; bases 3 y 4 → `−` y `+`; base 5 → solo `−`; bases 0 y 1 → ninguno. Así no se pueden generar `5+` ni `0±`/`1±` (el parser los rechaza). Fuera de escala (voz/OCR: «5+», «0±», «4-5») → fila ámbar «A revisar» y **sin valor** hasta que el médico elija. Un seleccionado = relleno del color del estado, con el número en blanco/oscuro según contraste. Tocar el seleccionado de nuevo lo devuelve a «No explorado». Ayuda al pulsar: la de la tabla MedBot §1.1 (p. ej. 4 → «Vence gravedad y resistencia moderada, pero débil»; 5- → «Casi normal: ligera debilidad»). Un MRC &lt; 5 es anormal por sí mismo: **no** lleva insignia de asimetría.
**Pares D/I: un solo control con `D · I · Bilateral`** (chips de 44 px, un toque, orden fijo D, I, Bilateral; el JSON usa L/R). `D` o `I`: un segmentado para ese lado y, debajo, el valor del otro lado en texto («I: MRC 5»). **`Bilateral` abre dos valores** (D arriba, I abajo, con su etiqueta de lado) para que **cada lado pueda ser distinto** (p. ej. MRC 4 izquierda / 5 derecha, o ROT 3+ derecha / 2+ izquierda). Si los dos lados coinciden, la fila arranca en `D`; si difieren, arranca en `Bilateral` para que se vean ambos. Estado de la cabecera: el común si coinciden; si no, «D MRC 3 · I MRC 5».

**Reflejos (ROT 0–4+).** Segmentos `0 1+ 2+ 3+ 4+` (03 §5.4: strings `"0"|"1+"|"2+"|"3+"|"4+"`). **Color:** `2+` verde (normal). `1+` y `3+` ámbar, mostrando el valor («1+ · Disminuido», «3+ · Vivo») **en vez de «Alterado»**, porque pueden ser normales si son simétricos. `0`, `4+` y el **clonus sostenido** en rojo. Si el interruptor «Con reforzamiento» está activo, el `0` (y el `1+`) pasan a **ámbar** (no se afirma ausencia). Aviso al elegir 4+: línea «¿Clonus?» con acceso a `Más → Clonus` (el 4+ **no activa** el clonus; es un ítem aparte). Un `+` suelto o «exaltados» de voz/foto no preseleccionan: segmentado vacío, hallazgo **sin confirmar**, nota «“Exaltados”: indica el grado (3+ vivos o 4+ muy vivos).»
**Insignia «Asimetría D/I»** (junto al control del reflejo —entre los dos valores en `Bilateral`—, solo si ambos lados están explorados; los valores por defecto cuentan como explorados): aparece si la diferencia es **≥ 1 grado**. Tooltip: «Diferencia de ≥1 grado entre lados (D 3+ · I 2+). La asimetría suele informar más que el grado aislado.» Color neutro/ámbar, icono `arrow-left-right`. **Nunca en rojo** y **sin decir qué lado es el patológico**. Si 1+ o 3+ son simétricos: ámbar en ambos, sin insignia.

**Plantar:** segmentado `Flexor | Extensor | Mudo | Equívoco | No obtenible` (en móvil, scroll horizontal con indicador o 2 filas; nunca recortar). Flexor = verde; extensor = rojo; **mudo, equívoco y no obtenible = neutro** (gris, icono `info`; no cuentan como normal ni como patológico). Ayuda de «Mudo»: «Sin respuesta». Clonus y Ashworth: tabla MedBot §1.3 (Ashworth se rotula siempre «Ashworth» para no confundir su `1+` con el de los ROT).

**Otros enumerados** usan el mismo componente segmentado (≥ 44 px), también con más de 4 opciones: los botones pasan a varias filas. **No hay selects nativos en el formulario.**

### 6.3 Chips de lateralidad y otros
- Chips compactos `D` · `I` · `Bilateral` (selección múltiple; `Bilateral` equivale a marcar D+I y se muestra activo cuando ambos lo están). Si el hallazgo admite línea media (p. ej. Weber), se añade el chip `Línea media` (`side.midline`). Altura 44 px (36 en escritorio), radio `pill`, texto 14/600. Seleccionado: borde y texto `--nl-primary`, fondo `color-mix(--nl-primary 14 %, surface)`.
- El contrato (0.2.1) envía el lado como enum `side` ∈ `{L, R, bilateral, midline}`. **La UI nunca muestra el código.** En **frases** (razonamiento, títulos, avisos): palabra completa con concordancia («izquierdo/izquierda», «derecho/derecha», «bilateral», «ambos/ambas», «línea media»). Abreviaturas «der.»/«izq.» y «D»/«I» **solo** en chips y etiquetas 3D. Helpers `adj` / `np` / `en` / `del` / `lado` / `hacia`: tablas y 18 plantillas en `docs/medical-review.md` §2 (no se copian aquí).
- **Ipsilateral / contralateral** los calcula la UI a partir de `side` (lado del hallazgo) y `lesion_side` (lado anatómico de la lesión): mismo lado → ipsilateral; distinto → contralateral. No hace falta otro parámetro. Formas invariables en género; con referente, «contralateral a la lesión»; sin referente, «del lado opuesto».
- Lateralidad en dirección (desviación de la lengua, mirada…): chips con la **etiqueta del destino** «Hacia D» / «Hacia I» (`hacia(R)` / `hacia(L)`; 03 §1) para no confundir lado corporal con dirección. En frases: «hacia la izquierda», no «hacia I».
- Chip de origen (solo lectura): `mic` Voz · `camera` Foto · `pencil-line` Manual · «Atajo».

### 6.4 Resto
- Campos de texto/número: 48 px de alto, 16 px de fuente, radio `md`, etiqueta siempre visible (no solo placeholder), unidad a la derecha.
- Interruptor «Presente / Ausente» en vez de casillas para signos clínicos.
- Botones: primario (relleno `--nl-primary`), secundario (contorno), terciario (texto), destructivo (solo «Descartar», texto rojo). Alto 48 móvil / 40 escritorio. Un solo primario por pantalla.

## 7. Revisar y confirmar (tras voz o foto)
Bloque obligatorio entre la extracción y el formulario final (03 §3 y §4). **Nada entra al motor hasta confirmarse.**
- **Móvil:** *hoja inferior* (alturas 50 % / 92 %), sobre la pantalla del formulario, con fondo atenuado (`--nl-overlay`). **Escritorio:** *panel lateral* derecho de 420 px (sustituye al panel de resultado mientras dura la revisión).
- Cabecera: título «Revisar y confirmar», subtítulo «N hallazgos detectados · M por revisar» (plural i18n: «1 hallazgo detectado»), chip de origen. Cadenas restantes y etiquetas de grupos: `docs/medical-review.md` §4.1.
- **Lista de hallazgos detectados**, todos en estado **«sin confirmar»** (azul, discontinuo, `circle-help`). Cada fila:
  - Etiqueta clínica («Flexión del codo D»; en frases, «flexión del codo derecho») y valor propuesto, **editable inline** (el mismo segmentado/chip de §6, sin salir de la hoja).
  - Si es ambiguo («exaltados», `+`): sin preselección y fila resaltada en ámbar «A revisar» + «Elige un valor para poder confirmar.»; bloquea «Confirmar todo» (03 §6.2).
  - Texto original de origen **plegado** bajo la fila («Ver texto original» → cita de la transcripción/OCR con el fragmento resaltado; para foto, miniatura recortada). Plegado por defecto para no ensuciar.
  - Acciones por fila: **«Confirmar»** (primario pequeño, `check`) y **«Descartar»** (terciario, `x`). Confirmar → pasa a *normal/alterado* y el hallazgo vuela a su sección del formulario (animación 200 ms). Descartar → fila tachada con «Deshacer» durante 5 s; el campo queda **no explorado**.
- Pie fijo: **«Confirmar todo»** (primario; solo se activa si no quedan filas ambiguas; si las hay, «Revisa 1 hallazgo / 2 hallazgos») y «Seguir en la exploración» (secundario: cierra la hoja dejando los hallazgos «sin confirmar» en la exploración).
- Conflictos entre vías (03 §2): la fila muestra ambos valores como dos opciones obligatorias («Voz: 4 · Foto: 5») hasta elegir.
- Después de confirmar queda la **confirmación final** de la exploración (03 §6: resumen por sistema + omitidos). «Localizar» siempre pasa por ahí; la hoja de este apartado no sustituye a esa comprobación.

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
### 8.2 Estructuras
Panel **«Estructuras»** (nunca «Capas»; botón con icono `layers`; popover en escritorio, hoja en móvil) con interruptores `eye`. Lista (escritorio; detalle y notas en MedBot §3.1):

1. Corteza cerebral
2. Sustancia blanca
3. Núcleos profundos
4. Cerebelo
5. Tronco del encéfalo
6. Pares craneales
7. Médula espinal
8. Raíces, plexos y nervios
9. Arterias
10. Territorios arteriales

**No se mencionan venas** (el atlas solo tiene arterias). Cada fila lleva muestra de color del sistema (§2.2) y control de opacidad (slider 0–100 en «Más»). Las estructuras sin modelo 3D **no se listan** (ningún aviso de «no disponible»). Por defecto: sistema de la localización + corteza translúcida si es profunda. En móvil pueden plegarse en 6 interruptores (Corteza · Estructuras profundas · Tronco y pares · Médula · Raíces, plexos y nervios · Arterias y territorios); los nombres largos de la lista quedan para escritorio. Ayuda de territorios: «Patrones de localización; no indican la causa».
### 8.3 Aislar y transparencia
- **Aislar** (`focus`): oculta el resto salvo la región tocada/lesión; segundo toque restaura.
- **Contexto / transparencia** (`ghost`): control de 3 niveles (Sólido · Translúcido · Contorno) que atenúa los sistemas no implicados (`--nl-viewer-dim`).
- Auto-transparencia de la corteza al resaltar estructuras profundas (tronco, núcleos, vasos), con interruptor para desactivarla.
### 8.4 Vistas predefinidas
Barra de chips (`ViewPresets`), grupo rotulado **«Vista»**: **Lateral izq. · Lateral der. · Superior · Inferior · Anterior · Posterior · Sagital medio · Corte axial** (los cortes son opcionales en v1). «Lateral izq./der.» es el lado **del paciente**. La vista inicial al mostrar un resultado es la sugerida por el motor (`camera_hint`). Transición de cámara 320 ms (`--nl-dur-slow`).
### 8.5 Etiquetas legibles en español
- Siempre un **nombre corto en español**, jamás el ID. Si no hay nombre corto: **no mostrar etiqueta** (hoy `registry.ts:22` devuelve el ID como fallback). El nombre completo va en el detalle del resultado, no en el visor.
- Regla MedBot §3.4: **máximo 14 caracteres sin el lado**; el lado va como sufijo « izq.»/« der.» (≤ 5 más) o chip I/D. Glosario (no se copia entero): «C. motora» (nunca «M1», homógrafo del segmento M1 de la ACM) · «C. sensitiva» · «Bulbo lateral» (sin el epónimo Wallenberg) · «ACM», «Terr. ACM», etc. Lista completa en `docs/medical-review.md` §3.4. Correcciones pendientes del registro (Neuro3D): «Par craneal 5 (Trigémino)» → «Nervio trigémino (V)»; «Bulbo lateral (grupo Wallenberg)» → «Bulbo lateral»; «Precentral» → nombre largo en el detalle, corto «C. motora» en el visor.
- Chip de etiqueta: fondo `--nl-viewer-label-bg`, texto 13–14 px/500, radio `sm`, borde `--nl-viewer-label-border`, línea guía a la estructura; contraste AA sobre cualquier fondo.
- Máx. 3 etiquetas fijas simultáneas (localización + 2); el resto bajo demanda. Orientación del paciente visible (cubo/brújula **D–I, A–P, Sup.–Inf.**) en una esquina: «Sup.–Inf.», nunca «S–I», para que la «I» no se confunda con «izquierda».
- Leyenda de **roles** (solo los presentes): «Localización más compatible» · «Posible afectación» (en alternativas: «Alternativa») · «Vía implicada» · «Sin signos de afectación» · «Territorio vascular compatible». Fin de «Lesión», «candidata (atenuado)» y «Respetada».
- Leyenda de **tipos**: solo si el médico indicó una naturaleza. Sin tipo: **un solo color** (`--nl-lesion-default`) y **sin leyenda de tipos**. Nunca mostrar «No especificada» como tipo del motor.
### 8.6 Posición de controles
- **Móvil:** barra flotante inferior del visor con 4 botones de 44 px (Estructuras · Vistas · Aislar · Restablecer); leyenda arriba a la izquierda, colapsable; orientación arriba a la derecha.
- **Escritorio:** barra vertical a la izquierda del visor + vistas predefinidas en la parte inferior central.
- Estados de carga: esqueleto del cerebro con texto «Preparando el atlas…» (no «Cargando atlas…» sin contexto); error de carga en §10.

## 9. Presentación del resultado
Orden fijo (de lo más importante a lo secundario):
1. **Título clínico**, 22 px/600: localización en una frase, con lado en palabra completa: «Lesión cortical frontoparietal izquierda» (no «ctx.l.precentral», no «izq.»).
2. **Resumen** (`ResultCard`): **Localización** (estructura + lado) · **Territorio vascular compatible** («arteria cerebral media izquierda, división superior»; en chips, «ACM»). **No hay «Tipo probable»**: el motor emite siempre `lesion_type = unspecified` y no infiere etiología. Si el médico indicó una naturaleza (campo opcional «Naturaleza de la lesión»; no altera el ranking ni el razonamiento), se muestra como chip de borde discontinuo rotulado **«Naturaleza de la lesión (indicada por ti)»**, con la lista de etiologías de §2.2 / MedBot §3.2. Sin tipo indicado: un solo color (`--nl-lesion-default`) y sin leyenda de tipos.
3. **Razonamiento en lenguaje clínico**: lista de 3–5 frases (hallazgo → inferencia), **sin numerar y sin IDs** de paso (`nrm.side.001`, `rnk.pars.001`, `drv.*`, `loc.*`, `h1`, `fit`, `score`, `rule_id` no se muestran; si hace falta explicar el orden: «Las posibilidades se ordenan según los hallazgos que explican y los que contradicen; lo no explorado no cuenta.»). Ejemplo: «Hemiparesia braquiofacial derecha → compatible con afectación de la vía corticoespinal izquierda» (nunca «→ lesión de…» ni causalidad). Decir **«primera/segunda motoneurona»**, nunca UMN/LMN. Se re-renderiza desde `template_id`+`params` (contrato 0.2.1) con las **18 plantillas** de MedBot §2.4 (T01–T18; no se copian aquí): `side` / `lesion_side` / `face_side` / `body_side` se localizan con los helpers; ipsilateral/contralateral lo calcula la UI. «clonus», no «clono».
4. **Otras posibilidades** (plegado): etiqueta graduada **«Más compatible / También compatible / Menos compatible»**, con ayuda (`info`): «Peso relativo entre las posibilidades mostradas. No es una probabilidad ni un diagnóstico.» Nunca porcentajes, «probable», «posible» suelto, ni «descartado/excluido». Umbrales ⚑ (criterio MedBot, sin validar): `docs/medical-review.md` §2.5. Cada hipótesis con «Qué no encaja» («No explica: …») o «Dato en contra» (T12b) en una línea.
5. **Qué falta explorar** (opcional, plegado): «Para afinar la localización, explora: …» (T13).
6. **Pie de prototipo** al final del bloque de resultado (§10.1), no en la cabecera ni en una franja fija, más la nota de validación neurológica.
Interacción: tocar una hipótesis cambia lo mostrado en el visor; tocar una estructura en el visor resalta las frases del razonamiento que la mencionan.
Estados: *sin resultado concluyente* y *resultado con baja confianza* (textos unificados en §10).

## 10. Reglas de copy (lenguaje de médico)
- Español de España, tuteo profesional («Añade…»), frases cortas, voz activa, sin signos de exclamación, sin humor, sin jerga de software.
- Usa términos de la práctica clínica: «Localizar», «Hallazgos», «Exploración» (no «Examen» ni «formulario» en copy visible), «No explorado», «Sin confirmar». Evita: «input», «payload», «parsear», «API», «capa», «capas», «fallback», «ID», «ítems», «extraídos», «modelada», «error 500», «UMN/LMN», «clono».
- Lateralidad: nunca el enum crudo. En prosa, palabra completa con concordancia; abreviaturas solo en chips y etiquetas 3D (§6.3). Anatomía con nombre completo y acentos en el detalle («Núcleo motor del trigémino (V) derecho»); en el visor, nombre corto ≤ 14 car. + « der.»/« izq.».
- Un mensaje = qué pasa + qué puede hacer el médico. Nunca culpar al usuario ni mostrar causa técnica.
### Plantillas
| Situación | Texto |
|---|---|
| Vacío: sin hallazgos | «Aún no hay hallazgos. Empieza por voz, foto o manualmente.» |
| Vacío: sin resultado | «Completa la exploración y pulsa Localizar.» |
| Revisión pendiente | «Tienes 3 hallazgos por confirmar antes de localizar.» |
| Ambiguo | «“Exaltados”: indica el grado (3+ vivos o 4+ muy vivos).» |
| Sin localización | «Con los hallazgos actuales no se puede localizar la lesión. Añade o confirma más datos de la exploración.» |
| Baja confianza | «Pocos hallazgos: la localización es orientativa.» |
| Estructura sin modelo 3D | (no se muestra nada en el visor: se resalta la estructura contenedora y, si hace falta, en el panel de resultado: «Se resalta la protuberancia; la estructura exacta no aparece en el atlas 3D.») |
| Atlas no carga | «No se ha podido cargar el atlas 3D. Comprueba la conexión e inténtalo de nuevo.» + [Reintentar] |
| Sin conexión (si aplica) | «Sin conexión. Los datos de la exploración se conservan en este dispositivo.» |
| Micrófono denegado | «No se puede acceder al micrófono. Actívalo en los ajustes del navegador o rellena la exploración manualmente.» |
| OCR baja confianza | «No se lee bien este texto. Revísalo o corrígelo antes de continuar.» |
| Fallo del motor | «No se ha podido calcular la localización. Tus datos no se han perdido; inténtalo de nuevo.» |
| Cargando | «Preparando el atlas…» · «Localizando…» |
| Éxito discreto | «Hallazgo confirmado» (toast 2 s) |
| Ayuda de la escala | «Peso relativo entre las posibilidades mostradas. No es una probabilidad ni un diagnóstico.» |
Estados de error: `InlineNotice` (icono + texto + acción) junto al elemento afectado; `Toast` solo para confirmaciones breves. Los detalles técnicos van a la consola de desarrollo, nunca a pantalla. Resto de avisos (contradicción, fase aguda, shock medular, dominancia, multifocal): `docs/medical-review.md` §4.2 y §5 (ocultar fugas del motor: `nrm.side.001`, `rnk.pars.001`, «recalculado por el motor…»).
### 10.1 Pie de prototipo (decisión VP, 2026-11-28)
**Sin franja fija** (se elimina el banner rojo de la demo actual). El aviso va como **pie discreto al final del resultado** (`ResultCard`), en `--nl-text-muted`, 12 px, sin color de alarma ni mayúsculas sostenidas. Texto exacto, no parafrasear:

> Herramienta de apoyo en fase de prototipo; no sustituye el juicio clínico

Debajo, en la misma tipografía, la nota:

> Pendiente de validación por neurólogo antes de uso con pacientes.

Claves i18n: `result.disclaimer`, `result.validationNote`. En pantallas sin resultado (formulario, revisión) el pie no se muestra.

## 11. Notas de implementación
1. Importar `ui/src/styles/tokens.css` una vez en la raíz de la app; el visor (`viewer3d`) debe consumir los mismos tokens (copiar o compartir vía paquete) en lugar de `app.css`.
2. `styles.ts` mantiene los colores en JS por necesidad (Three.js); un test sencillo puede comprobar que coinciden con los `--nl-lesion-*` y `--nl-sys-*`.
3. i18n (decisión VP, 2026-11-28): la **demo va solo en español**, pero **todo el copy** (UI, plantillas del §10, naturaleza de la lesión, estructuras del visor, lados, pie de prototipo) vive en un diccionario. Así se puede añadir EN más tarde sin tocar componentes. No hay cadenas literales en el JSX. No concatenar fragmentos de frase; sí interpolar parámetros (`{count}`, `{name}`, `{side}` ya localizado con helpers).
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
| `finding.state.*` | Estados de §6.1 | `unexplored` «No explorado» · `normal` «Normal» · `abnormal` (ROT ámbar: el valor, no «Alterado») · `unconfirmed` «Sin confirmar» |
| `side.*` y helpers | Enum `side` ∈ `{L,R,bilateral,midline}` | ver tabla siguiente; formas `adj`/`np`/`en`/`del`/`lado`/`hacia` en MedBot §2.2–2.3 |
| `exam.section.*` | Títulos de sistema | `mental` «Estado mental, lenguaje y habla» · `motor` «Fuerza y tono (motor)» · `meningeal` «Signos meníngeos» · … |
| `result.*` | Bloque de resultado | `disclaimer` y `validationNote` (§10.1) · `location` · `territory` «Territorio vascular compatible» · `nature` «Naturaleza de la lesión (indicada por ti)» · `confidence.low` · `scaleHelp` |
| `lesion.type.*` | Naturaleza (opcional) | `vascularIschemic` «Vascular isquémica» · `vascularHemorrhagic` · `vascularMalformation` · `tumoral` · `demyelinating` · `inflammatory` «Inflamatoria (no infecciosa)» · `infectious` «Infecciosa» · `traumatic` · `compressive` «Compresiva (extrínseca)» · `degenerative` · `metabolic` «Metabólico-tóxica» · `hereditary` «Hereditaria» · (`none` no se pinta) |
| `lesion.role.*` | Rol en el visor/leyenda | `lesion` «Localización más compatible» · `candidate` «Posible afectación» · `pathway` «Vía implicada» · `spared` «Sin signos de afectación» · `territory` «Territorio vascular compatible» |
| `viewer.structure.*` / `viewer.view.*` / `viewer.gesture.*` | Estructuras, vistas, gestos | `structure.cortex` «Corteza cerebral» · `structure.vessels` «Arterias» · `view.lateralL` «Lateral izq.» · cubo `axis.si` «Sup.–Inf.» (lista §8.2) |
| `copy.empty.*` / `copy.error.*` / `copy.loading.*` / `copy.success.*` | Plantillas del §10 | `copy.empty.findings` · `copy.error.atlas` · `copy.loading.atlas` |
| `reasoning.T01` … `reasoning.T18` | Plantillas del razonamiento | texto exacto en MedBot §2.4; `{side}` y afines se sustituyen **después** de los helpers; no mostrar el `template_id` |

**Localización de `side`** (obligatoria; la UI no muestra `L`/`R`/`bilateral`/`midline`). En frases, palabra completa; «izq.»/«der.» y D/I solo en chips y etiquetas 3D. Tabla breve (formas, contracciones, reserva «X (lado)» y 18 plantillas: MedBot §2.2–2.4):

| Clave / helper | es (ejemplo) |
|---|---|
| `adj(L, m/f)` · `adj(R, m/f)` | izquierdo / izquierda · derecho / derecha |
| `lado(L/R/bilateral/midline)` | lado izquierdo / lado derecho / ambos lados / línea media |
| `side.bilateral` / `ambos` | bilateral · ambos / ambas (según el sustantivo) |
| `side.midline` | en la línea media (solo sustantivos no pareados; si no, reserva «vermis (línea media)») |
| `side.L.short` / `side.R.short` | I / D (chips) |
| `side.L.abbr` / `side.R.abbr` | izq. / der. (etiquetas 3D) |
| `hacia(L)` / `hacia(R)` | en frases: «hacia la izquierda»; en chips: «Hacia I» / «Hacia D» |
| ipsilateral / contralateral | lo calcula la UI con `side` y `lesion_side` (invariable; «contralateral a la lesión») |

Regla: aplicar el helper adecuado (`adj`, `np`, `en`, `del`, `lado`, `hacia`) según el contexto. Si llega un valor desconocido, no se pinta el código: se omite el lado y se registra en consola de desarrollo.

## 12. Terminología: cerrada con MedBot
Cerrada el 2026-11-28. Fuente: `docs/medical-review.md`, sección «04-design-system.md — terminología MedBot» (tablas de escalas, helpers de lado, plantillas T01–T18, estructuras, etiologías, etiquetas 3D y copy de «Revisar y confirmar»). Este documento incorpora el veredicto; no duplica las tablas largas.

**Umbrales de la escala de hipótesis ⚑ sin validar** (criterio MedBot §2.5, sobre el peso relativo `confidence`): *Más compatible* = hipótesis de rango 1 y cualquier otra a ≤ 0,10 de ella; *También compatible* = resto con peso ≥ 0,15; *Menos compatible* = peso &lt; 0,15. Si el motor cambia la normalización, se recalibran. Otras ⚑ (definición de subgrados MRC, 0 vs 1+ con reforzamiento, umbral de clonus, siglas PICA/AICA/SCA, etc.) están listadas en MedBot §6.

**Pendiente de validación por neurólogo antes de uso con pacientes.** No hay citas bibliográficas (semiología de consenso). La nota visible del resultado está en §10.1.
