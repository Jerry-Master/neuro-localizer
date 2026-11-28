# Informe ejecutivo — sesión multi-agente NeuroLoc

**Fecha de la sesión:** sábado 28 de noviembre de 2026 (Europe/Madrid, UTC+1)  
**Owner:** Jose Perez Cano  
**Supervisor (VP):** bot `05faa744-b84c-4088-9cf5-e10805a44f8b`  
**Repo:** https://github.com/Jerry-Master/neuro-localizer (`main`)  
**Demo viva:** https://jerry-master.github.io/neuro-localizer/  
**Workspace en box:** `/workspace/neuroloc`  
**Este informe:** hechos tomados de transcripts de bots, `docs/*`, `git log` y memoria de workstream. La transcript completa Jose↔VP no fue exportable desde el subagente de documentación (ver `raw/VP/`).

---

## 1. Objetivo

Construir **NeuroLoc**: una app web que localiza lesiones neurológicas de forma **determinista e interpretable** a partir **solo del examen neurológico** (historial médico ignorado por ahora), con:

1. **Entrada clínica** por tres vías: voz; foto de informe con abreviaturas (p. ej. «O&A x3»); formulario determinista (MRC, ROT, etc.).
2. **Salida 3D**: atlas realista (corteza, tronco, médula, nervios, vasos/territorios) que resalta dónde está la lesión y de qué tipo.

Principio de Jose: primero que funcione, arquitectura simple, fácil de escalar; privacidad fuera de alcance por ahora.

## 2. Equipo

| Agente | Id | Rol |
|---|---|---|
| VP | `05faa744-b84c-4088-9cf5-e10805a44f8b` | Supervisor; habla con Jose; commits/pushes; control de tokens |
| MedBot | `293ec3e0-897d-4c56-9bf1-8e6eef77b363` | Asesor médico no técnico (ya existía) |
| NeuroAlgo | `91fe83e7-207e-4181-9d12-9505e49acb87` | Motor de reglas + contratos de datos |
| Neuro3D | `be89d4cb-d32e-431c-bbca-e924a3be21f7` | Visor 3D + atlas + IDs |
| NeuroUI | `d8924fe9-2c86-4c33-bf0e-190f79e637ff` | UI clínica (3 vías) |
| NeuroDesign | `0a9258f2-e521-4d3f-8fca-b21e7169bfef` | Diseño visual/producto (creado tras t12u) |
| NeuroQA | `d74b5dce-0857-427f-b917-fabc748b6e39` | Tester QA (creado tras t54u); Playwright e2e; PASS antes de publicar |

Prompts de creación y reconstruidos: `chats/agents/`.  
Transcripts raw: `chats/raw/<Nombre>/`.

## 3. Cronología (mismo día, 2026-11-28)

Orden aproximado según transcripts y `git log`:

1. **Kickoff:** Jose define NeuroLoc; VP asume supervisión; MedBot ya existe.
2. **Creación de bots técnicos** (≈16:21): NeuroAlgo → Neuro3D → NeuroUI, con descriptions largas en `profile.json`.
3. **Fase 0 docs:** brief (`docs/00-project-brief.md`), contrato (`01`), atlas IDs (`02`), UI spec (`03`), decisiones (`decisions.md`).
4. **MedBot** revisa abreviaturas, anatomía del registro y reglas del contrato (`docs/medical-review.md`).
5. **Blocker atlas:** Neuro3D tiende a esquemáticos; Jose exige fuentes reales y señala neuroanatomy.ca; se documenta búsqueda exhaustiva (`02a-atlas-sources-annex.md`, `asset-sources.md`).
6. **Licencias:** Jose decide ignorarlas de momento y registrar fuentes.
7. **Deploy:** intentos con tunnels/DropHTML rechazados; queda GitHub Pages + Actions; `gh` auth por device flow en el box.
8. **Fase 1 motor:** motor TS declarativo, contrato 0.2.0, tests (commit `3435a33`).
9. **Demo 3D inicial** publicada; Jose (t12u) la rechaza por elementos de debug/técnicos y pide listón clínico + NeuroDesign.
10. **NeuroDesign** crea sistema de diseño v0.1/v0.2 y plan de limpieza (`04`, `04b`, tokens); commits `b101659`, `86dc63f`, `3e98da8`.
11. **NeuroAlgo 0.2.1:** 185/185 tests, mononeuropatías + cono/cola, terminología; commit `cbbb9f9`.
12. **Atlas en Mac (t15u/t16u):** clonar repo en Desktop; carpeta `atlas/` gitignored; copia de raw falla por herramienta → plan: descargar desde fuentes originales con scripts reproducibles.
13. **Documentación (t19u):** carpeta `chats/` (este paquete).

### Commits relevantes (`git log` a la fecha del informe)

```
cbbb9f9 NeuroAlgo: contrato 0.2.1, 185 tests, mononeuropatías mediano/cubital/radial, cono/cola, terminología clínica
3e98da8 Diseño v0.2: terminología validada con MedBot, color de lesión único y etiologías
86dc63f Diseño: pie de prototipo, i18n ES, localización de lado; ignorar atlas/ local
b101659 NeuroDesign: sistema de diseño v0.1, tokens y plan de limpieza de la demo
3435a33 NeuroAlgo Fase 1: motor TS declarativo (45 reglas), contrato 0.2.0, 63 tests
3275ad6 Trabajo en curso de los bots (motor, tronco/médula, demos)
5e5e540 Add algo expected fixtures and tighten the test glob
7fec666 Initial commit: NeuroLoc prototype with GitHub Pages workflow
```

## 4. Decisiones de arquitectura

Fuente: `docs/decisions.md`, `docs/00-project-brief.md`.

- Stack **solo web**: React + TypeScript + Three.js/R3F; Vite; base `/neuro-localizer/` en producción.
- Idiomas: demo **ES**; i18n preparado para EN.
- STT: Web Speech API (interfaz intercambiable). OCR: Tesseract.js en navegador. Parseo de abreviaturas **determinista** (diccionario + reglas, sin LLM).
- Motor: TypeScript en navegador, reglas declarativas, sin ML.
- 3D: glTF + meshopt + LOD; presupuesto móvil ≤2 MB / ≤300k tris / 60 FPS; `?lod=low`; debug solo `?debug=1`.
- Campo omitido en examen = no explorado (no null).
- `reasoning_chain.params.side` ∈ `{L,R,bilateral,midline}` (contrato 0.2.1); UI localiza; mapeo a highlight Neuro3D `l/r/m`.
- Repo + Pages canónicos; raw de atlas fuera del git; scripts de generación sí versionados.
- Aviso de prototipo: **pie** del resultado (no banner fijo).

## 5. Blockers y soluciones

| Blocker | Qué pasó | Solución |
|---|---|---|
| Neuro3D afirma «no hay atlas de tronco» | Jose señala https://www.neuroanatomy.ca/3D/CWbrainstemPG.html; VP exige búsqueda exhaustiva | Anexo de fuentes (`02a`), Brainstem Navigator / AAN / HCP-1065 / etc.; neuroanatomy.ca es iframe Sketchfab (no rip); contacto `ckrebs@mail.ubc.ca` |
| Licencias de assets | Ralentizaban elección de fuentes | Jose: ignorar licencias ahora; registrar en `asset-sources.md`; él contactará autores |
| Contrato enorme (~93 KB / ~1900 líneas en un doc) | Difícil de revisar y versionar | Docs ligeros; schemas/fixtures JSON en `algo/`; contrato versionado 0.2.x |
| Hosting demo | Tunnels / DropHTML | Jose rechaza terceros; **GitHub Pages** + workflow Actions |
| Auth `gh` en el box | Hacía falta push | Device flow + `gh auth setup-git` (scopes repo/workflow); secretos no documentados aquí |
| Demo con debug | Lista de estados fallback/IDs, botón «API: highlight», caso «Prueba», etc. | NeuroDesign `04b-demo-cleanup.md` (~35 ítems); listón clínico; NeuroDesign creado |
| Márgen caso 5 (peroneo) | Top-1 correcto pero por malas razones / margen flojo | Recheck MedBot + NeuroAlgo: scores 0,74 / 0,16 / 0,10; ≥2 hipótesis; discriminadores declarativos |
| Enum de lado en `params` | VP dijo no; NeuroUI necesita lado para plantillas i18n | VP revoca P4: enum tipado en contrato 0.2.1 (`decisions.md`) |
| Copia de atlas (1,1 GB) al Mac | CopyToBox/archivos grandes fallan o piden muchas aprobaciones | Clonar repo en Desktop; `atlas/` gitignored; descargar desde fuentes públicas con scripts del pipeline; permisos «Siempre permitir» en ejecución local |
| Permisividad de bots | Jose: «sé exigente» | Brief actualizado; no aceptar «no hay fuente» sin anexo |

## 6. Qué corrigió MedBot

Fuente principal: `docs/medical-review.md` (821 líneas).

### Anatomía / registro (Neuro3D)
- Núcleos/tractos del tronco: correctos pero **insuficientes** para localizar por examen → lista prioritaria (corticobulbar, tracto espinal del V, simpáticos descendentes, Edinger-Westphal, PPRF/riMLF, fascículos intraaxiales de pares, núcleos cocleares, ARAS, etc.).
- Decusaciones: lado del ID = anatómico de la estructura; el motor traduce a lado corporal (R1b).
- Territorios ACA/ACM/ACP, Adamkiewicz (esquemática admitida), plexos mínimos.
- **T8:** segmento T8 ≈ vértebra **T5–T6** (registro); MedBot retira su «T6–T7» suelto; **sin cambio** de mallas 3D.

### Abreviaturas / UI
- Ambiguas no auto-resueltas (RC, HH, MII/EII, etc.); RCP vs reanimación; escalas MRC con subgrados; ROT; plantar separada.
- Ampliaciones de pares craneales, músculos motor, etc. en `03-ui-spec.md`.

### Reglas del motor (recheck v0.2.0)
- Recuento: **45** reglas en la tabla de recheck.
- Veredictos parseados del recheck: **24 approved**, **21 corregir** (UMN/LMN, hemiparesia vs monoparesia, varias LOC-*, `RNK-PARS-001`, etc.).
- Ranking diferencial: razonable en casos revisados; caso 5 exige margen y ≥2 hipótesis con discriminadores correctos.
- Tras NeuroAlgo 0.2.1: 10 golden con top-1 correcto y margen (≥0,5 y ≥2× top-2); peroneo 0,74 / L5 0,16 / ciático 0,10. Quedan reglas en `corrected_pending_recheck` / pendientes de nuevo recheck (NeuroAlgo reportó 24 aprobadas y 43 pendientes en su mensaje a VP).

### Terminología (con NeuroDesign)
- MRC/ROT colores; «Más/También/Menos compatible»; no mostrar «tipo probable» del motor (`lesion_type=unspecified`); lado en palabras; «Estructuras» no «Capas»; «Exploración»; prohibir fugas `nrm.side.001`, UMN/LMN, «clono», «fit».

## 7. Qué corrigió NeuroDesign

Fuentes: `docs/04-design-system.md`, `docs/04b-demo-cleanup.md`, commits de diseño.

- Tokens `--nl-*` claro/oscuro; color de lesión único por defecto; etiologías como contexto del médico.
- Layouts móvil/escritorio; formulario; «Revisar y confirmar»; visor; resultado clínico; copy.
- **Limpieza demo (P0):** quitar lista de estados fallback/IDs/roles en inglés (`App.tsx`), botón «API: highlight», aviso «capa no disponible», caso «Prueba», ID en tooltip/selección, títulos técnicos de demos.
- Decisiones VP aplicadas: pie de prototipo; demo solo ES; `side` siempre localizado.
- Pendiente: umbrales de escala de hipótesis sin validar (⚑); validación por neurólogo humano.

## 8. Qué corrigió Jose

- Stack web-only; no nativo.
- Exigencia de atlas reales + ejemplo neuroanatomy.ca.
- Licencias aplazadas con registro de fuentes.
- Hosting solo GitHub Pages (rechazo DropHTML/tunnels).
- Listón de demo clínica sin debug; creación de NeuroDesign.
- Atlas originales en `~/Desktop/neuro-localizer/atlas/` (no en git) + scripts reproducibles en el repo.
- Documentar la sesión multi-agente en `chats/` para replay (Grok Bot u open models).

## 9. Estado al cerrar el primer paquete `chats/` (17:49 Europe/Madrid)

El estado posterior (versión 2, contrato 0.2.2, visor a pantalla completa, NeuroQA) está en la **§12**.

- **Live:** https://jerry-master.github.io/neuro-localizer/ (aún no cumple el listón t12u de «modelo 3D entero + UI clínica limpia»; VP no debe enseñar hasta pasar revisión de capturas).
- **Motor:** contrato **0.2.1**, **185/185** tests, typecheck/build OK (`cbbb9f9`). Reglas nuevas: mediano (STC), cubital, radial, cono, cola de caballo.
- **Diseño:** v0.2 en docs + tokens; limpieza 04b en curso en UI/viewer.
- **3D:** pipeline y fuentes documentados; tronco/médula/vasos realistas en progreso; debug debe quedar tras `?debug=1`.
- **UI Phase 1:** formulario primero, luego OCR, luego voz; coordinado con NeuroDesign.
- **Atlas locales:** carpeta `atlas/` en Desktop del Mac (gitignored); scripts de descarga/generación a cargo de Neuro3D.

## 10. Issues abiertos y siguientes pasos (para un equipo que retome)

1. Completar mallas realistas de tronco, médula e irrigación; navegación táctil; capturas → revisión VP → push → enseñar Pages a Jose.
2. Aplicar **todo** `04b-demo-cleanup.md` (P0 primero).
3. NeuroAlgo: aplicar las 21 correcciones MedBot restantes / recheck; luego primera motoneurona, UNM y miopatía con golden cases (según plan VP).
4. NeuroUI Phase 1 en `ui/` conectada al motor; i18n ES.
5. Validación humana por neurólogo (umbrales de hipótesis, anatomía ⚑).
6. Contacto de licencias/royalties (Jose) usando `docs/asset-sources.md`.
7. Subir/verificar scripts `viewer3d/pipeline/` reproducibles + README de un comando.
8. No reintroducir hosts de terceros; no commitear `atlas/` raw ni secretos.

## 11. Limitaciones de este paquete de chats

- Transcript **completa** Jose↔VP: no accesible vía herramientas de transcript desde el subagente documentador; hay summary parcial, mensajes reconstruidos y el tráfico VP↔bots extraído de cada bot (`raw/VP/`).
- Subagentes puntuales (executors de NeuroAlgo/NeuroDesign/etc.): sus ids aparecen en tool calls; no se exportó una carpeta por cada sand-subagent (el trabajo queda en el working tree y en la transcript del bot padre).
- Grok Bot genérico `0c5556f1-…` (onboarding) no forma parte del equipo NeuroLoc.

## 12. Sesión v2 (tarde del 28 de noviembre, tras el primer paquete `chats/`)

**Corte anterior:** commit `e8628fa` (17:49 Europe/Madrid), este informe §§1–11.  
**Corte de esta actualización:** ~18:55 Europe/Madrid. Transcripts de bots reexportadas/ampliadas; la transcript Jose↔VP sigue sin ser leíble por API desde un subagente (se usan el parent t32u–t55u y los briefs de VP en los chats de los bots).

### 12.1 Lo que pidió Jose (versión 2, usable antes del 75 % de tokens)

Tras ver la app en Pages, Jose pidió una segunda versión usable con:

1. **Nunca «información insuficiente»** si hay al menos un hallazgo anormal: siempre una localización (aunque sea gruesa y con incertidumbre). «Insuficiente» solo con cero anormales, y entonces decir qué explorar.
2. **3D ampliable a pantalla completa**, usable en Safari iPhone, con **como máximo tres controles** visibles (demasiadas opciones en el visor).
3. **Formulario usable:** todo normal por defecto, solo se toca lo alterado; secciones plegables, botones grandes, «Localizar» fijo abajo; un «No explorado» de un toque.
4. **Pantallas reales en Figma** (página «Pantallas» del archivo de diseño), en móvil.

Más adelante, en el chat (textos en `raw/VP/jose-mensajes-reconstruidos.md`):

- t32u / t46u: los atlas en crudo (también `.nii`) en su Mac; la descarga no había llegado.
- t33u / t42u: recortar alcance para publicar antes del 75 %; preguntar si ya estaban el 3D, el formulario y los tests.
- t34–t36: primero pensó subir el plan de Figma; luego **se negó a pagar** y pidió quedarse en el plan gratis.
- t38–t39: que VP metiera las pantallas desde el navegador, «como un humano»; Jose se logueó si hacía falta.
- t48u: subir todos los cambios al repo para verlos en la página.
- t51u: **no se puede salir de pantalla completa** en el iPhone; añadir un tester para estos detalles.
- t53u–t54u: testar también en web; **crear un bot tester**, no testar VP («you are the vicepresident»).
- t55u: actualizar `chats/` y revisar si la descarga del atlas había terminado.

### 12.2 Cómo se resolvió cada petición

**Motor (nunca vacío con un anormal).** NeuroAlgo entregó una red de seguridad en `algo/src/rules-coarse.ts` (reglas `LOC-CRS-*`, nivel grueso, tope de peso 0,5, status `low_confidence`). Contrato **0.2.2** aditivo: provenance `'default'` se excluye antes de puntuar (no discrimina ni descarta hipótesis), según MedBot. Cero anormales → `insufficient` + `suggested_exams`. Batería combinatoria: **26.913** exámenes (2.297 de 1 signo + 24.616 de 2); `npm test` **223/223**, tsc limpio. Los goldens de top-1 no cambian (conus 0,92→0,88; foot_drop_l5 0,77→0,55, aún con margen). Las familias nuevas detalladas (UNM, miopatía, etc.) quedan diferidas y entran por la vía gruesa. Publicado en `e5e1fe9`.

**Formulario.** NeuroUI: secciones plegables, normales por defecto, botones ≥44 px (0 selects), «Localizar» fijo abajo. MedBot lo aceptó con condiciones (mensaje a VP ~18:27): los defaults llevan provenance `default` y el motor no los usa como evidencia; el médico no puede tratar lo omitido como explorado. **Empiezan como «No explorado»:** fondo de ojo, campos visuales, plantar/Babinski, clonus, propiocepción y vibración, nivel sensitivo, silla de montar y esfínteres, Romberg y marcha (paciente encamado), reflejos no rutinarios (abdominales, liberación frontal). Si un default contradice un alterado, se avisa. Ajuste posterior: Marcha entera en «No explorado»; con cero alterados, el resultado dice «No has marcado hallazgos alterados…» y lista solo «Pendiente de explorar» (nunca lo que se ve normal por defecto). Parte de esto quedó en `e5e1fe9`; los últimos ajustes de resultado 0.2.2 y de la lista «Pendiente de explorar» estaban **sin commit** al cerrar esta actualización (73 tests en verde según NeuroUI; luego 68+ y e2e a 390 px).

**3D a pantalla completa.** Neuro3D: ruta `#/visor`, overlay fijo que respeta safe-area, lesión encuadrada, 3 controles (Ampliar / Estructuras / Recentrar). Se cierra con Cerrar, Reducir, Esc y el botón atrás. Entrega sin commit primero; entró en `e5e1fe9`. **Bug en producción (iPhone Safari):** Jose no podía salir de pantalla completa (t51u). Neuro3D no reprodujo el fallo en el commit `e5e1fe9` con WebKit iPhone 15, pero cerró causas probables (pointerup + click de respaldo, `touch-action: manipulation`, z-index 1200, `closeVisor` fuerza la salida a los 350 ms si `history.back()` no hace nada, overlay con `inset:0` en vez de `100dvh`). Su prueba `viewer3d/scripts/visor-webkit.mjs` reportó 96 PASS / 0 FAIL en emulación Linux; el arreglo **sigue sin commit** y falta confirmación en el iPhone real de Jose. NeuroQA debe validarlo antes de republicar.

**Figma.** NeuroDesign preparó las 4 pantallas móviles (390 px) como maqueta (`/workspace/neuroloc-figma/mock/screens.html` y capturas), pero **no pudo escribir en el archivo**: la cuenta de Jose está en el plan Starter y Figma cortó el acceso al llegar al cupo de llamadas MCP (20 lecturas/mes según la doc; las de escritura, en teoría, no cuentan, pero el corte ya estaba activo). Jose primero dijo que subiría el plan y que le avisaran para subir las pantallas; luego se negó a pagar y pidió una vía en el plan gratis. VP metió las 4 pantallas **como imágenes** en la página «Pantallas» del archivo [NeuroLoc — Sistema de diseño y pantallas](https://www.figma.com/design/v2MVjOOUUiacqOgVYTn6Nm/NeuroLoc-%E2%80%94-Sistema-de-dise%C3%B1o-y-pantallas?node-id=1-100) desde el navegador, tras el login de Jose; no gasta cupo MCP. Los 6 borradores antiguos no se tocaron. No son capas editables. Pendiente: sustituirlas por capas nativas cuando se renueve el cupo, con el mínimo de llamadas.

**Atlas locales en el Mac.** La primera descarga a `~/Desktop/neuro-localizer/atlas` **falló en silencio**: el Mac se desconectó al lanzarla y no se comprobó. Se relanzó. El plan es ~**69 archivos / ~1,1 GB** desde las fuentes originales, con sha256. Los volúmenes se guardan en `.nii` / `.nii.gz` (p. ej. Liu `ArterialAtlas.nii`); Desikan es superficie `.gii` y BodyParts3D son mallas `.obj`. Los glb derivados de ONA exigieron `npm ci` en el pipeline. A las ~18:45, VP informó **689 MB de ~1,1 GB**, en BodyParts3D (penúltima fuente). En t55u Jose pidió revisar si ya había terminado (comprobación a cargo de VP en ese turno).

### 12.3 Commits de esta franja (`e8628fa` → `e5e1fe9`)

```
e5e1fe9 v2: formulario simplificado (normal por defecto + No explorado), visor 3D ampliable a pantalla completa con 3 controles, motor con red de seguridad (ningún hallazgo anormal sin localización, defaults no discriminan), contrato 0.2.2
e77c71f Neuro3D: encuadre automático de la lesión, panel de estructuras cerrado por defecto, corteza atenuada en lesiones de tronco/médula
1a96c2c UI: lesiones medulares (spans) como localización más compatible, con leyenda y etiqueta
620dfff Neuro3D: tronco y médula resaltados en la app (arterias ocultas y territorio translúcido en lesiones de tronco/médula), S3–S5, hashes del pipeline fijados
6faa87e Snapshot integrado: motor (218 tests), tronco/médula y registro actualizados, workflow instala deps compartidas (Node 22)
5c9f73e Publicar la app clínica ui/ en GitHub Pages + arreglos de UX (ayuda del visor, etiquetas, contadores)
5cf60bd Neuro3D: pipeline reproducible desde atlas originales (fetch_raw.sh, build_all.sh, RAW_DIR, README con URLs y sha256)
```

Live de `e5e1fe9`: https://jerry-master.github.io/neuro-localizer/ (aún no incluye el arreglo de salida del visor ni los últimos ajustes de resultado 0.2.2 / «Pendiente de explorar»).

### 12.4 NeuroQA y lección de orquestación

Jose (t51u, t53u, t54u) pidió un tester que recorra la app en iPhone simulado **y en web**, y que **VP no teste** («create a tester bot, dont test yourself, you are the vicepresident»). VP creó **NeuroQA** (`d74b5dce-0857-427f-b917-fabc748b6e39`) a las 18:51 Europe/Madrid. Encargo: validar el arreglo de salida a pantalla completa en WebKit iPhone 15 y escritorio; terminar `ui/e2e/` (iPhone 15 WebKit, Pixel 7, Desktop Chrome, Desktop Safari); engancharla a `.github/workflows/pages.yml` para bloquear el deploy si falla; reportar bugs a los dueños. No commit. Al exportar esta carpeta, NeuroQA había empezado las dos vías y aún no había entregado el PASS.

**Lección:** *VP must not test; delegate to NeuroQA.* El vicepresidente orquesta, publica y habla con Jose; las pruebas de producto las hace el bot tester, con evidencia, antes de cada publicación.

### 12.5 Pendiente al cierre de esta actualización

1. PASS de NeuroQA del arreglo de salida de `#/visor` (iPhone 15 + escritorio) y de la batería e2e; enganche al workflow; **entonces** VP comitea lo que sigue sin commit y republica.
2. Sin commit en el árbol (no formar parte de un commit de solo `chats/`): arreglo iOS del visor, resultado 0.2.2 / «Pendiente de explorar», tests e2e, capturas QA, `visor-webkit.mjs`, etc.
3. Familias de reglas detalladas (UNM, miopatía, …) y gestos extra del 3D (diferidos por presupuesto).
4. Figma: capas editables cuando se renueve el cupo Starter; no subir de plan (Jose no paga).
5. Verificar en el Mac que la descarga de atlas (~69 ficheros, ~1,1 GB) haya terminado y que los `.nii` / `.nii.gz` abran.
6. Confirmación humana en el iPhone de Jose de que se sale de pantalla completa.
