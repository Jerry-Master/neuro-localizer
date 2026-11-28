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

## 9. Estado actual (al cerrar este informe)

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
