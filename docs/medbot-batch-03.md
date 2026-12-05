# MedBot — lote 03: síndromes de una palabra, casos de libro, léxico y comparación con chatbots

> **⚠️ Validación por neurólogo pendiente.** Este documento lo ha redactado MedBot (agente, no médico) a partir de fuentes públicas y de ejecutar el parser y el motor del repo. Nada de lo que aquí aparece, ni las expansiones de síndromes, ni los «esperados», ni los obligatorios/opcionales, debe pasar al catálogo, a las reglas ni a los tests dorados sin la revisión y firma de un neurólogo. ⚑ marca lo dudoso o lo que pide decisión clínica.

**Repo:** `/workspace/neuroloc` @ `d24e2d3` (refrescado 16:35, motor sin cambios; ruleset 0.6.0, esquema `exam` 0.3.0). **Fecha:** 05-12-2026 (Europe/Madrid).
**Artefactos reproducibles** (fuera del repo): `/workspace/medbot-notes/batch-03/` → `syn9/syn9.mjs` (+ `syn9-results.json`, `syn9.log`), `syn9/extra.mjs` (+ `extra-results.json`, `extra.log`), `run.mjs` + `cases.mjs` + `results.json` (batería de casos), `lexicon/lexicon.mjs` + `lexicon/test-parser.mjs` + `parser-results.*`. El parser se probó con `parser-harness/parser.bundle.mjs` (esbuild de `ui/src/parse/parser.ts`, misma revisión). El motor se llamó con `localize(exam, { registry: docs/atlas-registry-draft.json })`.
**Leído para este lote:** `docs/phase3-input-proposal.md` y `docs/06-engine-scaling-design.md` (no editados). Este anexo responde a la pregunta 4 de la propuesta de fase 3 (el listado de síndromes lo cierra MedBot en un anexo) y da respuesta provisional ⚑ a las preguntas 1 y 2 (ver 1.1 y 1.2).

**Fuentes.** NCBI Bookshelf (StatPearls) rechaza la descarga directa desde la caja (curl → página reCAPTCHA; WebFetch → 403). Las URL de NCBI se verificaron con el buscador web el 05-12-2026 (título y extracto del artículo devueltos por el índice) y, cuando fue posible, con el resumen de Europe PMC (API REST, descarga real). Las marcadas «descargada» se leyeron completas. No se cita nada que no se haya abierto en este lote.

## Convenciones

- `{S}` = lado del **hemicuerpo afectado** (lo que dicta el clínico: «derecha/izquierda»). `{O}` = el lado opuesto. En heminegligencia, `{S}` = **hemiespacio ignorado**. El motor devuelve la lesión; la expansión nunca escribe el lado de la lesión.
- **Obligatorio** = el ítem que define el síndrome; sin él la propuesta no se aplica. **Opcional** = se propone desmarcado o «a confirmar»; nunca se escribe sin confirmar.
- **Exclusión** = combinación que contradice el síndrome; la UI debe bloquear o avisar antes de aplicar.
- Todo síndrome entra como **propuesta sin confirmar** (`src: 'shortcut'`, `ok: false`, ciclo de `Review.tsx`), como pide la propuesta de fase 3.
- Parser (prueba real, `parseText`): ✅ escribe el valor directamente · 🟡 propone opciones correctas a confirmar · 🟠 pregunta sin opciones o con opciones que no desambiguan · ❌ no lo reconoce (`unparsed`) o lo interpreta mal.
- Motor: `req·min` = solo obligatorios; `req+opt·min` = obligatorios + opcionales; `req+opt·conf` = lo mismo sobre exploración normal completa (casilla «Confirmo como normales las secciones no tocadas»). Formato: regla | atlas | lado | confianza | síndrome.
- 🆕 = **hace falta un campo nuevo en el formulario/esquema**.

## 1. Los 9 síndromes prioritarios

### Resumen

| # | Síndrome | Parser hoy | Motor con la expansión completa | Hueco principal |
|---|---|---|---|---|
| 1 | Heminegligencia | ✅ con lado («heminegligencia izquierda»); ❌ paráfrasis | ⚑ `undetermined`, parietal derecho 0,19; **empeora a 0,00 al añadir extinción o desviación de la mirada** | Motor: negligencia aislada no localiza y los signos acompañantes restan |
| 2 | Hemiparesia | 🟠 pregunta grupos y MRC; ❌ «HMPD», «HP derecha» | ❌ **sin reflejos: `multifocal` = radiculopatías C6+C8+L4**; con piramidal: cápsula interna 0,95 | Motor: hemiparesia sin signos piramidales cae en SNP |
| 3 | Piramidal | 🟠 pregunta («es una interpretación»); ✅ Babinski/RCP | `undetermined`, SNC izquierdo 0,50 (grueso) | Aceptable; expandir en la UI |
| 4a | Facial central | 🟡 «PFC»/«central» propone bien; 🟠 «con frente normal» sigue dando 2 opciones; ❌ «facial central derecho», «surco nasogeniano» | `undetermined` 0,50 (altura indeterminada); con disociación automático-voluntaria → `localized` 0,79 | Parser: desambiguación por la frente |
| 4b | Facial periférica | 🟡 «PFP»/«Bell» propone bien; 🟠 «afecta la frente» da 2 opciones | ✅ `localized` VII periférico 0,95 | Parser: «afecta/no arruga la frente» |
| 5 | Broca | ✅ «afasia de Broca/motora»; 🟠 «no fluente», «de expresión»; ❌ «Broca» suelto | ✅ frontal perisilviano izq. 0,79 → 0,95 | Parser |
| 6 | Wernicke | ✅ «afasia de Wernicke/sensitiva» (pero «sensitiva» abre además una pregunta de sensibilidad); ❌ «jergafasia», «Wernicke» suelto | ✅ temporal perisilviano izq. 0,79 → 0,95 | Parser |
| 7 | Cerebeloso | 🟠 pregunta; ✅ dismetría/disdiadococinesia sueltas; ❌ **«right cerebellar syndrome» → parálisis facial (Bell)** | `undetermined` 0,50 (`req·min`); `localized` hemisferio cerebeloso ipsilateral 0,95 solo con exploración completa | Parser: falso positivo grave |
| 8 | Meníngeo | 🟠 pregunta sin opciones; ✅ signos sueltos y «negativos» | `undetermined` + aviso `MENINGEAL_SIGNS` (correcto: no localiza) | Faltan campos de contexto 🆕 |
| 9 | Hemihipoestesia | 🟡 propone lado+modalidades; 🟠 ignora «incluye/respeta la cara»; ❌ «HH» se ofrece solo como hemianopsia | Tálamo VPL contralateral 0,34 si incluye cara; parietal grueso 0,20 si no se indica; **excepción si falta `modalities`** | Esquema exige modalidades; motor lanza TypeError |

---

### 1.1 Heminegligencia

**Términos.** ES: heminegligencia, negligencia (visuo)espacial unilateral, hemiinatención, negligencia hemiespacial. Coloquial: «ignora el lado izquierdo», «no hace caso a lo de su izquierda», «solo come de la mitad del plato», «se choca con el marco de la puerta izquierda». Abreviaturas: no hay estándar ⚑ (evitar «HN»). Dictado: «heminegligencia izquierda», «negligencia visual y táctil izquierda», «extinción visual/sensitiva izquierda», «sin heminegligencia». EN: *hemispatial neglect, unilateral (spatial) neglect, hemineglect, left neglect*.

**Expansión** (`{S}` = hemiespacio ignorado; casi siempre `L` tras lesión derecha):

| Ítem | Valor | Tipo |
|---|---|---|
| `/mental_status/neglect/side` | `{S}` | **Obligatorio** |
| `/mental_status/neglect/modalities[]` | `visual` y/o `tactile`, `motor`, `auditory` | Opcional; se confirma a mano (no se infiere) |
| `/cranial_nerves/II/visual_extinction` | `present` | Opcional ⚑. 🆕 **no tiene lado**: hace falta `/cranial_nerves/II/visual_extinction/{L,R}` |
| `/sensory/extinction/{S}` | `present` | Opcional |
| `/cranial_nerves/eom/gaze_deviation` | `{O}` (mira hacia la lesión) | Opcional, solo si se observa |
| `/mental_status/cortical_signs/anosognosia` | `present` | Opcional, asociado frecuente, no definitorio |

**Exclusiones.** `neglect/side=none` con cualquiera de los anteriores. No inferir hemianopsia (`visual_fields`) desde la negligencia: la fuente insiste en que no es un defecto de campo. Extinción sola ≠ negligencia (la fuente la distingue): «extinción visual izquierda» no debe escribir `neglect/side`. ⚑ Negligencia derecha (`{S}=R`) es posible pero rara; el motor ya avisa `NEGLECT_IN_DOMINANT_HEMISPHERE`.

**Parser hoy** (10 frases): ✅ «heminegligencia izquierda», «negligencia izquierda», «left neglect» → `neglect/side="L"`; ✅ «sin heminegligencia» → `none`; 🟡 «heminegligencia» sin lado → pregunta none/L/R; ✅ «extinción visual izquierda» → `II/visual_extinction="present"` (**pierde el lado**); ✅ «extinción sensitiva izquierda» → `sensory/extinction/L`; ❌ «hemiinatención izquierda», «ignora el hemiespacio izquierdo», «no atiende a estímulos del lado izquierdo» → `unparsed` (curioso: `NAMES` incluye «hemiatencion» pero no «hemiinatención»). «heminegligencia izquierda visual y táctil» → solo el lado; las modalidades se pierden sin aviso.

**Motor** (expansión completa, `syn9.log`):
- `L req·min`: `undetermined` — LOC-CRS-041 | ctx.r.lobe_parietal | R | **0,19**.
- `L req+opt·min` y `·conf`: `undetermined` + `MULTIFOCAL_OR_UNEXPLAINED` — LOC-CRS-011/041 | ctx.r.lobe_parietal | R | **0,00**.
- Variantes (`extra.log`): + modalidades = igual (0,19); + extinción sensitiva → 0,06 `UNEXPLAINED_FINDINGS`; + extinción visual → 0,06 y aparece «vía visual bilateral»; + desviación de la mirada a la D → 0,06 y aparece «tronco, línea media».
- Con hemiparesia y signos piramidales izquierdos: ✅ `localized` LOC-CTX-002 | ctx.r.lobe_parietal | R | 0,94 | SYN.NONDOMINANT_HEMISPHERE.
- **Esperado** (fuente): parietal posterior/unión temporoparietal derecha. **Veredicto:** lado y lóbulo correctos, confianza muy baja; **fallo de diseño:** los signos que confirman la negligencia (extinción, desviación de la mirada) se tratan como hallazgos no explicados y bajan la confianza. **Arreglo:** que LOC-CRS-041 (o una regla LOC-CTX nueva) *explique* `sensory/extinction/{S}`, `II/visual_extinction` y `gaze_deviation={O}`.

**Fuentes.** StatPearls, *Spatial Neglect* — https://www.ncbi.nlm.nih.gov/books/NBK562184/ (verificada vía buscador: «failure to attend, respond, or perceive stimuli within the space contralateral to a cerebral lesion… most often involving the right posterior parietal cortex… in the absence of primary sensory or motor impairments»). Li K, Malhotra PA, *Spatial neglect*, Pract Neurol — https://pmc.ncbi.nlm.nih.gov/articles/PMC4602245/ (vía buscador: la negligencia «should be distinguished from the related phenomenon of sensory extinction»; los pacientes graves desvían la mirada hacia el lado de la lesión).

---

### 1.2 Hemiparesia

**Términos.** ES: hemiparesia, hemiplejia/hemiplejía (MRC 0), paresia faciobraquiocrural, hemiparesia de predominio braquial/crural, hemiparesia proporcionada/desproporcionada. Coloquial: «flojera del lado derecho», «debilidad de medio cuerpo», «no mueve el brazo y la pierna derechos». Abreviaturas: HMP, HMPD/HMPI, HP ⚑ (HP también = hipertensión pulmonar/historia previa; evitar), «MRC 4/5». Dictado: «hemiparesia derecha 4/5», «hemiparesia izquierda de predominio braquial», «Barré y Mingazzini positivos a la derecha». EN: *hemiparesis, hemiplegia, right-sided weakness*.

**Expansión:**

| Ítem | Valor | Tipo |
|---|---|---|
| `/motor/groups/{g}/{S}` para los grupos visibles (`shoulder_abduction`, `elbow_flexion`, `elbow_extension`, `wrist_extension`, `finger_flexion`, `finger_abduction`, `hip_flexion`, `knee_extension`, `knee_flexion`, `ankle_dorsiflexion`, `ankle_plantarflexion`) | grado MRC dictado; sin grado → **pendiente** (propuesta ⚑: preseleccionar `4` sin confirmar, nunca escribirlo) | **Obligatorio** (≥1 grupo de brazo y ≥1 de pierna) |
| `/motor/groups/{g}/{O}` | `5` | Obligatorio solo si el clínico confirma el lado sano |
| `/motor/maintenance/arm/{S}` | `pronator_drift` (Barré) | Opcional |
| `/motor/maintenance/leg/{S}` | `downward_drift` (Mingazzini) | Opcional |
| `/gait/pattern` | `hemiparetic` | Opcional |
| Predominio braquial/crural | distinto grado por grupo | Se expresa con los grados; 🆕 opcional: campo `distribution` (`proportional`, `brachial`, `crural`, `faciobrachial`) para no obligar a 11 grados |

**Exclusiones.** Solo brazo o solo pierna → monoparesia, no hemiparesia. Debilidad bilateral → tetra/paraparesia. La cara no se incluye: si se dicta «faciobraquiocrural», añadir el preset VII central (1.4a) a confirmar. ⚑ Plantar y ROT **no** forman parte de la hemiparesia (pertenecen a «piramidal»), pero ver el arreglo del motor: sin ellos el motor falla.

**Parser hoy:** 🟠 «hemiparesia derecha», «HMP derecha», «right hemiparesis», «hemiparesia izquierda de predominio braquial», «paresia faciobraquiocrural derecha» → pregunta «Paresia (derecho): indica los grupos y el grado MRC en el formulario» sin opciones; 🟠 «hemiparesia derecha 4/5», «… MRC 3» → «Fuerza 4: falta el grupo muscular» (el grado se pierde); 🟠 «hemiplejia izquierda» → «Plejía… (MRC 0)» sin opciones; ✅ «Barré positivo derecho» → `maintenance/arm/R="downward_drift"` ⚑ (Barré en el brazo suele ser `pronator_drift`; revisar mapeo); ✅ «hemiparesia derecha con Babinski» → plantar extensor + pregunta; ❌ «HP derecha», «HMPD», «HMPI», «debilidad del hemicuerpo derecho», «flojera en el lado derecho», «right sided weakness» → `unparsed`.

**Motor:**
- `R/L req·min` (11 grupos a 4, lado sano 5): ❌ `multifocal` + `MULTIFOCAL_LESIONS`, `UNEXPLAINED_FINDINGS`, `ACUTE_PHASE_UMN_MAY_BE_FLACCID` — LOC-RAD-016 raíz C6 | LOC-RAD-018 raíz C8 | LOC-RAD-041 raíz L4, 0,21 cada una. Con opcionales → 0,06; con exploración completa (ROT normales 2+) → 0,02. Igual con MRC 3 y con facial central añadido.
- + signos piramidales del mismo lado: ✅ `localized` LOC-SUB-001 | wm.{lesión}.internal_capsule_posterior_limb | 0,95 | SYN.PURE_MOTOR_HEMIPARESIS (también con MRC 2 y con facial central).
- **Esperado:** hemiparesia proporcionada sin otros signos = vía corticoespinal contralateral (cápsula interna/protuberancia ventral en lagunar puro motor); como mínimo «SNC contralateral». **Veredicto:** ❌ incorrecto sin reflejos (el aviso `ACUTE_PHASE_UMN_MAY_BE_FLACCID` se emite pero no se usa). **Arreglo (alta prioridad):** debilidad ipsilateral de brazo + pierna en ≥2 miotomas no contiguos debe favorecer SNC contralateral frente a la suma de radiculopatías (penalizar `multifocal` de 3 raíces cuando una hipótesis focal central lo explica todo).

**Respuesta ⚑ a la pregunta 2 de fase 3:** el grado MRC no debe inventarse; proponer `4` preseleccionado pero pendiente es aceptable si queda «sin confirmar». Plantar y tono no entran en «hemiparesia», pero la UI debería sugerir explorarlos (el motor los necesita).

**Fuentes.** StatPearls, *Lacunar Syndromes* — https://www.statpearls.com/kb/viewarticle/44336/ (**descargada**: «Pure Motor Hemiparesis: weakness on one side of the body (face, arm, and leg) without cortical signs and sensory symptoms… most commonly the internal capsule… or… the ventral pons»). StatPearls, *Neuroanatomy, Motor Neuron* — https://www.ncbi.nlm.nih.gov/books/NBK554616/ (vía buscador: síndrome de motoneurona superior con hiperreflexia, espasticidad, Babinski; lesiones por encima de la decusación → déficit contralateral). StatPearls, *Cerebrovascular Disease* — https://www.ncbi.nlm.nih.gov/books/NBK430927/ (vía buscador: «subtle arm weakness can be picked up by performing a pronator drift»).

---

### 1.3 Síndrome piramidal

**Términos.** ES: síndrome piramidal, signos piramidales, piramidalismo, signos de liberación piramidal, síndrome de primera motoneurona/motoneurona superior. Coloquial: «reflejos muy vivos», «Babinski». Abreviaturas: Sd. piramidal, 1.ª MN, MNS, RCP extensor, ROT exaltados/vivos, «+++». Dictado: «síndrome piramidal derecho», «Babinski derecho», «RCP extensor derecho», «ROT vivos en hemicuerpo derecho», «Hoffmann positivo derecho», «clonus aquíleo agotable». EN: *pyramidal signs, upper motor neuron signs, UMN syndrome, extensor plantar*.

**Expansión:**

| Ítem | Valor | Tipo |
|---|---|---|
| `/reflexes/plantar/{S}/response` | `extensor` | **Obligatorio** ⚑ (o, en su defecto, ROT 3+ con Hoffmann; decisión clínica) |
| `/reflexes/deep_tendon/{biceps,triceps,patellar,achilles}/{S}` | `3+` | **Obligatorio** (los visibles) |
| `/reflexes/plantar/{O}/response`, `/reflexes/deep_tendon/*/{O}` | `flexor`, `2+` | Solo si se confirma el lado sano |
| `/reflexes/pyramidal_signs/hoffmann/{S}` | `present` | Opcional |
| `/reflexes/clonus/ankle/{S}/state` | `unsustained`/`sustained` | Opcional |
| `/motor/tone/{upper_limb,lower_limb}/{S}` | `spastic` | Opcional |
| `/reflexes/superficial/abdominal_*/{S}` | `reduced`/`absent` | Opcional |
| Bilateral («piramidalismo bilateral») | `{S}` = R y L | Permitido |

**Exclusiones.** Plantar `flexor` en `{S}` con «piramidal» → pedir confirmación. ROT `0`/`1+` en `{S}` → contradicción salvo fase aguda (aviso existente `ACUTE_PHASE_UMN_MAY_BE_FLACCID`). Tono `rigid_*` = extrapiramidal, no piramidal.

**Parser hoy:** 🟠 «síndrome piramidal derecho», «sd piramidal», «signos piramidales derechos», «piramidalismo derecho», «pyramidal signs on the right» → pregunta «Síndrome piramidal: es una interpretación; registra plantar, ROT, tono y fuerza» **sin opciones**; ✅ «Babinski derecho», «RCP extensor derecho», «reflejo cutáneo plantar extensor derecho», «signos de Babinski bilaterales» → plantar extensor; 🟡 «ROT vivos en hemicuerpo derecho» → propone 3+ en los 5 ROT visibles; ❌ «hiperreflexia derecha» → `unparsed`.

**Motor:** `R` (todas las variantes, también + Hoffmann): `undetermined` + `COARSE_LOCALIZATION_ONLY` — LOC-CRS-001 | cns_unspecified | L | 0,50; resumen «sistema nervioso central, lado izquierdo». **Esperado:** vía corticoespinal izquierda, altura indeterminada sin más datos. **Veredicto:** ✅ correcto para lo que hay (grueso pero honesto). **Arreglo:** ninguno en motor; en la UI, el botón «síndrome piramidal» debe proponer la expansión con opciones (hoy la pregunta no ofrece ninguna).

**Fuentes.** StatPearls, *Neuroanatomy, Pyramidal Tract Lesions* — https://www.ncbi.nlm.nih.gov/books/NBK540976/ (resumen **descargado** de Europe PMC, PMID 31082020: «spasticity, hyperactive reflexes, weakness, and a Babinski sign… characteristic of an upper motor neuron (UMN) lesion»). StatPearls, *Neuroanatomy, Motor Neuron* — https://www.ncbi.nlm.nih.gov/books/NBK554616/ (vía buscador).

---

### 1.4 Facial: central frente a periférica

#### 1.4a Parálisis facial central

**Términos.** ES: parálisis/paresia facial central, supranuclear, de tipo central, «que respeta la frente», «frente conservada/normal», «desviación de la comisura», «borramiento del surco nasogeniano». Abreviaturas: PFC, «VII central». Dictado: «PFC derecha», «parálisis facial central derecha», «paresia facial derecha con frente respetada», «desviación de la comisura bucal a la izquierda» (⚑ la comisura se desvía **hacia el lado sano**; el lado débil es el contrario). EN: *central / upper motor neuron facial palsy, forehead-sparing facial weakness, facial droop*.

**Expansión:**

| Ítem | Valor | Tipo |
|---|---|---|
| `/cranial_nerves/VII/lower_face/{S}` | `weak` | **Obligatorio** |
| `/cranial_nerves/VII/forehead/{S}` | `normal` | **Obligatorio (exclusión clave)** |
| `/cranial_nerves/VII/eye_closure/{S}` | `normal` | Obligatorio ⚑ (la fuente: frente *y párpado* respetados en ~75 %; un cierre algo débil no descarta central) |
| `/cranial_nerves/VII/automatic_voluntary_dissociation/{S}` | `present` | Opcional (sube la confianza del motor) |
| `/cranial_nerves/VII/taste_anterior/{S}`, `/hyperacusis/{S}` | `normal`, `absent` | Exclusión: si están alterados, no es central |

**Exclusiones.** `forehead/{S}=weak` → no es central (pasa a periférica/completa). Disgeusia o hiperacusia ipsilateral → periférica. «Desviación de la comisura a la izquierda» → `{S}` = derecha (el parser lo hace al revés, ver abajo).

**Parser hoy:** 🟡 «parálisis facial central derecha», «PFC derecha», «right central facial palsy» → propone exactamente lower_face weak + forehead normal + eye_closure normal; 🟡 «paresia facial central derecha» → lo mismo **y además** abre «Paresia (derecho): indica los grupos…» (falso positivo de «paresia»); 🟠 «parálisis facial derecha con frente normal», «… frente conservada», «paresia facial derecha que respeta la frente», «parálisis facial supranuclear derecha», «asimetría facial derecha» → ofrece **las dos** opciones (central y completa): el hueco que señaló VP sigue abierto; 🟠 «desviación de la comisura bucal a la izquierda» → propone lado **L** débil ⚑ (debería ser R); ❌ «facial central derecho», «facial central izquierdo», «borramiento del surco nasogeniano derecho», «left facial droop» → `unparsed`.

**Motor:** `R req·min` = caso C01: `undetermined` + `HEIGHT_UNDETERMINED` — LOC-CN-009 | ctx.l.precentral.face | L | 0,50 | SYN.CENTRAL_FACIAL. Con disociación automático-voluntaria: ✅ `localized` 0,79, resumen «Corteza motora facial / opérculo frontal izquierda o corona radiada–rodilla de la cápsula interna». Simétrico para `L`. **Esperado:** vía corticobulbar contralateral, altura indeterminada. **Veredicto:** ✅ correcto (la indeterminación de altura es honesta). Con hemiparesia + piramidal del mismo lado → cápsula interna 0,95 (lagunar motor puro, coherente con la fuente).

#### 1.4b Parálisis facial periférica

**Términos.** ES: parálisis facial periférica, parálisis de Bell, «a frigore», idiopática, «afecta la frente», «no arruga la frente», lagoftalmos, signo de Bell. Abreviaturas: PFP, «VII periférico». Dictado: «PFP derecha», «parálisis de Bell derecha», «no cierra el ojo derecho», «signo de Bell derecho». EN: *peripheral / lower motor neuron facial palsy, Bell palsy*.

**Expansión:**

| Ítem | Valor | Tipo |
|---|---|---|
| `/cranial_nerves/VII/forehead/{S}` | `weak` | **Obligatorio (exclusión clave)** |
| `/cranial_nerves/VII/lower_face/{S}` | `weak` | **Obligatorio** |
| `/cranial_nerves/VII/eye_closure/{S}` | `weak` | Obligatorio ⚑ (el preset `peripheral` del catálogo **deja el cierre ocular como está**; el preset `complete` lo marca débil. Decidir si «periférica» implica cierre débil) |
| `/cranial_nerves/VII/taste_anterior/{S}` | `reduced`/`absent` | Opcional (localiza proximal a la cuerda del tímpano) |
| `/cranial_nerves/VII/hyperacusis/{S}` | `present` | Opcional (proximal al estapedio) |
| Fenómeno de Bell | — | 🆕 no existe campo (opcional) |
| Lagrimeo/ojo seco | — | 🆕 no existe campo (opcional; Schirmer) |

**Exclusiones.** `forehead/{S}=normal` → no periférica. Bilateral → pensar en SGB/sarcoidosis/Lyme (no aplicar como «Bell» bilateral sin confirmar).

**Parser hoy:** 🟡 «parálisis facial periférica derecha», «PFP derecha», «parálisis de Bell derecha», «Bell derecho», «right Bell palsy», «signo de Bell derecho» → propone las 3 componentes débiles (⚑ «signo de Bell» es un fenómeno, no un diagnóstico; aceptable como propuesta); 🟠 «parálisis facial derecha que afecta la frente», «… que incluye la frente» → ofrece las dos opciones con **la central primero**; 🟠 «no arruga la frente en el lado derecho» → «Frente: elige normal | weak» (no entiende la negación).

**Motor:** `R` (todas las variantes): ✅ `localized` — LOC-CN-007 | cn.7.r.nerve | R | 0,95 | SYN.PERIPHERAL_FACIAL, resumen «Nervio facial (VII) derecho periférico». **Esperado:** VII ipsilateral (o núcleo en la protuberancia). **Veredicto:** ✅.

**Arreglo de parser (4a+4b):** tratar «frente normal/conservada/respetada», «respeta la frente» como → central y «afecta/incluye la frente», «no arruga la frente» como → periférica; «comisura desviada a X» → lado débil = opuesto a X.

**Fuentes.** StatPearls, *Facial Nerve Palsy* — https://www.ncbi.nlm.nih.gov/books/NBK549815/ (vía buscador: los ictus corticales causan «contralateral weakness of the lower two-thirds of the face, with preservation of forehead and eyelid function in about 75% of patients»; los ictus pontinos imitan una periférica). StatPearls, *Facial Nerve Anatomy and Clinical Applications* — https://www.ncbi.nlm.nih.gov/books/NBK554569/ (vía buscador: inervación bilateral del cuadrante superior; en la lesión de motoneurona superior solo se paraliza el cuadrante inferior contralateral). Merck Manual Professional, *Facial Nerve Palsy* — https://www.merckmanuals.com/professional/neurologic-disorders/neuro-ophthalmologic-and-cranial-nerve-disorders/facial-nerve-palsy (vía buscador: la central respeta la frente y permite cerrar los ojos con fuerza).

---

### 1.5 Afasia de Broca

**Términos.** ES: afasia de Broca, afasia motora, de expresión, no fluente, anterior; lenguaje telegráfico, agramatismo. Coloquial: «no le salen las palabras», «habla a trompicones pero entiende». EN: *Broca / expressive / nonfluent / motor aphasia*. Abreviaturas: no hay estándar (⚑ «AM» ambiguo).

**Expansión** (sin lateralidad propia; el hemisferio lo infiere el motor desde `meta/handedness` y `language/dominant_hemisphere`):

| Ítem | Valor | Tipo |
|---|---|---|
| `/mental_status/language/fluency` | `nonfluent` | **Obligatorio** |
| `/mental_status/language/comprehension` | `intact` | **Obligatorio (exclusión clave)** |
| `/mental_status/language/repetition` | `impaired` | **Obligatorio** |
| `/mental_status/language/aphasia_type` | `broca` | **Obligatorio** |
| `/mental_status/language/naming` | `impaired` | Opcional («grados variables de anomia») |
| `/mental_status/language/writing` / `reading` | `impaired` / según explore | Opcional |
| `/speech/apraxia_of_speech` | `present` | Opcional (asociado frecuente) |
| `/mental_status/language/dominant_hemisphere` | `L` | Opcional; no inferir en zurdos |

**Exclusiones.** `comprehension=impaired` → global, no Broca. `repetition=intact` → transcortical motora. `fluency=fluent` → no Broca. Disartria sola ≠ afasia.

**Parser hoy:** ✅ «afasia de Broca», «afasia motora», «afasia motora de Broca» → `aphasia_type="broca"` (**solo el tipo**; fluencia/comprensión/repetición no se rellenan); 🟠 «afasia de expresión», «afasia no fluente», «Broca aphasia», «expressive aphasia» → «Afasia: indica el tipo…» sin opciones; 🟡 «lenguaje telegráfico» → pregunta fluencia con 3 opciones; ❌ «Broca» suelto, «habla telegráfica, comprende bien» → `unparsed`.

**Motor:** `req·min`: ✅ `localized` — LOC-CTX-003 | ctx.l.lobe_frontal | L | 0,79 | SYN.ISOLATED_APHASIA; resumen «Corteza frontal perisilviana izquierda (área de Broca; hemisferio dominante)». Con opcionales/completa → 0,95. En zurdo: igual + aviso `ASSUMPTION_LEFT_LANGUAGE_DOMINANCE` (correcto). Con hemiparesia y facial central derechas → LOC-CTX-001 frontal perisilviano izq. 0,79 (SYN.DOMINANT_FRONTAL_PERISYLVIAN) / putamen izq. 0,21. **Veredicto:** ✅.

**Fuentes.** StatPearls, *Aphasia* — https://ncbi.nlm.nih.gov/books/NBK559315 (vía buscador: «Broca aphasia: … nonfluent, telegraphic, effortful, and dysprosodic speech… intact comprehension, varying degrees of anomia, and are unable to repeat»). StatPearls, *Neuroanatomy, Broca Area* — https://www.ncbi.nlm.nih.gov/books/NBK526096/ (vía buscador: giro frontal inferior posterior del hemisferio dominante, BA 44/45).

---

### 1.6 Afasia de Wernicke

**Términos.** ES: afasia de Wernicke, sensitiva, de comprensión, fluente, posterior; jergafasia, parafasias, neologismos. Coloquial: «habla mucho pero no se le entiende y no entiende». EN: *Wernicke / receptive / fluent / sensory aphasia, jargon aphasia*.

**Expansión:**

| Ítem | Valor | Tipo |
|---|---|---|
| `/mental_status/language/fluency` | `fluent` | **Obligatorio** |
| `/mental_status/language/comprehension` | `impaired` | **Obligatorio (exclusión clave)** |
| `/mental_status/language/repetition` | `impaired` | **Obligatorio** |
| `/mental_status/language/aphasia_type` | `wernicke` | **Obligatorio** |
| `/mental_status/language/naming`, `reading`, `writing` | `impaired` | Opcional |
| Parafasias / jerga / neologismos | — | 🆕 no existe campo (opcional; útil para separar de confusión) |
| Anosognosia del déficit lingüístico | — | ⚑ hoy solo `cortical_signs/anosognosia` (pensado para hemiplejia) |

**Exclusiones.** `repetition=intact` → transcortical sensitiva. `fluency=nonfluent` → global. ⚑ Riesgo clínico: confundir con síndrome confusional; la UI no debe aplicar «Wernicke» si `consciousness≠alert` sin aviso.

**Parser hoy:** ✅ «afasia de Wernicke» → `aphasia_type="wernicke"` (solo tipo); ✅+❌ «afasia sensitiva» → `wernicke` **y además** abre «Alteración sensitiva: indica modalidad, territorio y lado» (falso positivo de «sensitiva»); 🟡 «afasia de comprensión», «afasia fluente con mala comprensión» → pregunta comprensión intact|impaired; 🟡 «lenguaje fluente con parafasias, no comprende» → pregunta fluencia; 🟠 «Wernicke aphasia», «receptive aphasia» → pregunta sin opciones; ❌ «jergafasia», «Wernicke» suelto → `unparsed`. ⚑ «Wernicke» suelto también evoca encefalopatía de Wernicke: el parser debe preguntar, no asumir.

**Motor:** `req·min`: ✅ `localized` — LOC-CTX-003 | ctx.l.lobe_temporal | L | 0,79 | SYN.ISOLATED_APHASIA; resumen «Corteza temporal perisilviana izquierda (área de Wernicke; hemisferio dominante)». Con opcionales → 0,95. **Veredicto:** ✅.

**Fuentes.** StatPearls, *Wernicke Aphasia* — https://www.ncbi.nlm.nih.gov/books/NBK441951/ (vía buscador: «fluent aphasia characterized by markedly impaired auditory–verbal comprehension with relatively preserved rate, prosody, and grammar but frequent semantic and phonemic paraphasias, neologisms, and jargon»). StatPearls, *Aphasia* — https://ncbi.nlm.nih.gov/books/NBK559315 (vía buscador: lesión posterior → afasia fluente con comprensión alterada y parafasias).

---

### 1.7 Síndrome cerebeloso

**Términos.** ES: síndrome cerebeloso (hemisférico/de línea media o vermiano), ataxia cerebelosa, hemiataxia, dismetría, disdiadococinesia, temblor intencional, habla escándida, marcha atáxica/de borracho/con aumento de base. Abreviaturas: Sd. cerebeloso, «DN/TR» (dedo-nariz/talón-rodilla) ⚑. Dictado: «síndrome cerebeloso derecho», «dismetría dedo-nariz derecha», «disdiadococinesia derecha», «marcha con aumento de base», «ataxia de tronco». EN: *cerebellar syndrome, cerebellar ataxia, dysmetria, dysdiadochokinesia, intention tremor, scanning speech*.

**Expansión** (`{S}` = lado de la ataxia de miembros = **lado de la lesión** cerebelosa; admite `bilateral`):

| Ítem | Valor | Tipo |
|---|---|---|
| `/coordination/finger_nose/{S}` | `dysmetria` (o `intention_tremor`) | **Obligatorio** (≥2 de las 3 pruebas ⚑) |
| `/coordination/heel_shin/{S}` | `ataxic` | **Obligatorio** (idem) |
| `/coordination/rapid_alternating/{S}` | `dysdiadochokinesia` | **Obligatorio** (idem) |
| `/coordination/rebound/{S}` | `impaired` | Opcional |
| `/gait/pattern` | `cerebellar_ataxic` | Opcional |
| `/gait/tandem`, `/gait/lateropulsion` | `impaired`/`unable`, `{S}` | Opcional |
| `/coordination/truncal_ataxia` | `present` | Opcional (vermis/línea media) |
| `/speech/dysarthria` + `dysarthria_type` | `present` + `ataxic_scanning` | Opcional |
| `/cranial_nerves/eom/nystagmus/*` | `present`, `gaze_evoked` | Opcional |
| `/motor/tone/*/{S}` | `reduced` | Opcional (hipotonía) |

**Exclusiones.** `limited_by_weakness` en la prueba → no atribuir a cerebelo (ataxia-hemiparesia o paresia). Romberg positivo con dismetría ausente → ataxia sensitiva, no cerebelosa (el cerebeloso es inestable ya con ojos abiertos: `romberg/unsteady_eyes_open=true`). Debilidad MRC <4 en el mismo miembro → avisar.

**Parser hoy:** 🟠 «síndrome cerebeloso (derecho/izquierdo)», «sd cerebeloso derecho» → «Síndrome: es una interpretación; registra coordinación, marcha y nistagmo» sin opciones; ✅ «dismetría derecha», «dismetría dedo-nariz derecha» → `finger_nose/R`; ✅ «dismetría bilateral» → ambos; ✅ «disdiadococinesia derecha»; ✅ «marcha cerebelosa» → `cerebellar_ataxic`; 🟡 «ataxia de la marcha» → pregunta cerebelosa|sensitiva; ❌ «ataxia derecha», «hemiataxia derecha» → `unparsed`; ❌❌ **«right cerebellar syndrome» y «cerebellar syndrome» → proponen PARÁLISIS FACIAL completa (R o L)**: la regla de Bell casa «bell» dentro de «cere*bell*ar». Falso positivo grave; corregir con límite de palabra.

**Motor:** `R req·min`: `undetermined` — LOC-CRS-050 | cb.r.hemisphere | R | 0,50 (resumen «cerebelo derecho»). `req+opt·min`: 0,21 + `MULTIFOCAL_OR_UNEXPLAINED` (⚑ los opcionales —marcha, lateropulsión, disartria escándida— restan en vez de sumar). `req+opt·conf`: ✅ `localized` LOC-CB-001 | cb.r.hemisphere | R | 0,95 | SYN.CEREBELLAR_HEMISPHERE. Bilateral `min`: 0,06 + multifocal; `conf`: dos hipótesis de hemisferio a 0,50 (⚑ esperado: cerebelo difuso/bilateral o tóxico-degenerativo). Solo ataxia de tronco + marcha: LOC-CRS-051 línea media 0,26. **Esperado:** hemisferio cerebeloso ipsilateral (o sus conexiones). **Veredicto:** lado correcto; confianza solo con exploración completa. **Arreglo:** que LOC-CB-001 explique marcha cerebelosa, lateropulsión ipsilateral y disartria atáxica.

**Fuentes.** StatPearls, *Cerebellar Dysfunction* — https://www.ncbi.nlm.nih.gov/books/NBK562317/ (vía buscador: dificultad de coordinación, desequilibrio y trastornos de la marcha). StatPearls, *Dysdiadochokinesia* — https://www.ncbi.nlm.nih.gov/books/NBK559262/ (vía buscador). Walker HK, *The Cerebellum*, Clinical Methods — https://www.ncbi.nlm.nih.gov/books/NBK392/ (vía buscador: «Ataxia: unsteadiness or incoordination of limbs, posture, and gait»).

---

### 1.8 Síndrome meníngeo

**Términos.** ES: síndrome meníngeo, meningismo, signos meníngeos, rigidez de nuca/nucal, Kernig, Brudzinski, opistótonos. Abreviaturas: Sd. meníngeo, «SM» ⚑ (choca con «sin megalias»/esclerosis múltiple). Dictado: «signos meníngeos positivos/negativos», «rigidez de nuca», «Kernig y Brudzinski positivos». EN: *meningism(us), meningeal signs, nuchal rigidity, neck stiffness*.

**Expansión** (sin lateralidad):

| Ítem | Valor | Tipo |
|---|---|---|
| `/meningeal/nuchal_rigidity` | `present` | **Obligatorio** ⚑ (o ≥1 de los tres; decisión clínica) |
| `/meningeal/kernig` | `present` | Opcional-propuesto (a confirmar) |
| `/meningeal/brudzinski` | `present` | Opcional-propuesto (a confirmar) |
| Fiebre, cefalea, fotofobia, alteración de consciencia | — | 🆕 no existen (contexto, no localización; útil para la tríada) |
| «Signos meníngeos negativos» | los tres `absent` | Propuesta inversa |

**Exclusiones.** Rigidez cervical por espondiloartrosis/parkinsonismo (la fuente lo advierte): si `motor/tone=rigid_*`, avisar. Kernig unilateral → pensar en Lasègue (radicular), no meníngeo.

**Parser hoy:** 🟠 «síndrome meníngeo», «sd meníngeo», «signos meníngeos positivos», «meningismo», «meningeal signs» → «Síndrome meníngeo: indica cada signo en el formulario» **sin opciones**; ✅ «rigidez de nuca», «rigidez nucal», «Kernig positivo», «Kernig negativo», «Brudzinski positivo», «Kernig y Brudzinski positivos»; 🟡 «signos meníngeos negativos» → propone los tres `absent` (bien).

**Motor:** todas las variantes: `undetermined` + `MENINGEAL_SIGNS` — LOC-CRS-053 | undetermined | bilateral | 0,50 (solo rigidez de nuca: 0,08). **Esperado:** no localizador (irritación meníngea difusa); lo correcto es avisar y sugerir pruebas. **Veredicto:** ✅ comportamiento correcto.

**Fuente.** McMaster Textbook of Internal Medicine, *Meningeal Irritation Signs* — https://mcmastertextbook.one/en/chapter/785-b31.i.1.25.-meningeal-irritation-signs (**descargada**: técnica de rigidez de nuca, Brudzinski y Kernig; «Kernig sign is bilateral (as opposed to Lasègue sign in sciatica)»; Brudzinski sensible y poco específico, Kernig específico y poco sensible).

---

### 1.9 Hemihipoestesia

**Términos.** ES: hemihipoestesia, hemianestesia, hemihipoalgesia, síndrome sensitivo puro, hipoestesia hemicorporal. Coloquial: «acorchamiento de medio cuerpo», «no siente bien el lado derecho». Abreviaturas: HHD/HHI ⚑, «HH» ⚑ (choca con hemianopsia homónima; el parser ya pregunta). Dictado: «hemihipoestesia derecha que incluye la cara», «hemihipoestesia izquierda para todas las modalidades», «hipoestesia termoalgésica en hemicuerpo derecho». EN: *hemisensory loss, hemihypoesthesia, hemianesthesia*.

**Expansión:**

| Ítem | Valor | Tipo |
|---|---|---|
| `/sensory/patterns/hemibody/side` | `{S}` | **Obligatorio** |
| `/sensory/patterns/hemibody/value` | `hypo` (o `anesthesia`) | **Obligatorio** |
| `/sensory/patterns/hemibody/modalities[]` | p. ej. `pain_temp`, `light_touch`, `vibration`, `proprioception` | **Obligatorio por esquema** (el esquema lo exige; sin él el examen es inválido); valores a confirmar |
| `/sensory/patterns/hemibody/includes_face` | `true`/`false` | **Obligatorio en la práctica ⚑**: cambia la localización (ver motor) |
| `/sensory/overall/{modalidad}` | `abnormal` | Opcional (coherencia) |
| `/sensory/cortical/*/{S}` | `impaired` | Opcional (cortical → parietal) |

**Exclusiones.** Cara de un lado y cuerpo del otro → patrón `crossed` (tronco), no hemicorporal. Nivel sensitivo → medular. Disociación termoalgésica/posicional entre lados → Brown-Séquard o bulbar.

**Parser hoy:** 🟡 «hemihipoestesia derecha», «hemianestesia derecha» (⚑ se propone `value=hypo`, no `anesthesia`), «… para todas las modalidades» → propone `side` + `value=hypo` + modalidades (2 o 4); 🟠 «… que incluye la cara», «… sin afectar la cara» → misma propuesta y el resto queda `unparsed` (no rellena `includes_face`); 🟠 «hipoestesia en hemicuerpo derecho», «hipoestesia hemicorporal derecha» → pregunta genérica sin opciones; 🟠 «hipoestesia termoalgésica en hemicuerpo derecho» → solo pregunta `overall/pain_temp`; 🟠 «HH derecha», «HHD» → solo ofrece hemianopsia homónima (la hemihipoestesia se menciona en el texto, no como opción); ❌ «acorchamiento del lado derecho», «hemihipoalgesia derecha», «right hemisensory loss» → `unparsed`.

**Motor:**
- Sin `modalities` (`req·min` literal): examen **inválido** por esquema y el motor **lanza `TypeError: Cannot read properties of undefined (reading 'includes')`**. En la UI no debería pasar (`validateExam` corre antes), pero el motor no es robusto ⚑.
- Con modalidades e `includes_face=true`: `undetermined` — LOC-SUB-003 | sub.l.vpl | L | 0,34 | SYN.PURE_SENSORY_THALAMIC (simétrico para `L` → sub.r.vpl).
- Con `includes_face=false` o sin indicarlo: `undetermined` — LOC-CRS-011 | ctx.l.lobe_parietal | L | 0,20 (grueso).
- + hemiparesia y piramidal del mismo lado: ✅ `localized` LOC-SUB-005 | wm.l.internal_capsule_posterior_limb | 0,95 | SYN.SENSORIMOTOR_LACUNAR.
- **Esperado:** hemihipoestesia pura de cara, brazo y pierna, todas las modalidades, sin signos corticales = tálamo lateral contralateral (VPL/VPM). **Veredicto:** dirección correcta, confianza baja (0,34). ⚑ Que `includes_face` ausente se interprete como «respeta la cara» no es seguro; mejor tratarlo como desconocido.

**Fuentes.** StatPearls, *Lacunar Syndromes* — https://www.statpearls.com/kb/viewarticle/44336/ (**descargada**: «Pure Sensory Stroke: … unilateral numbness of the face, arm, and leg without cortical signs or motor deficits. All sensory modalities are impaired»; infarto del tálamo lateral). StatPearls, *Cerebrovascular Disease* — https://www.ncbi.nlm.nih.gov/books/NBK430927/ (vía buscador: ACP profunda → «hemisensory loss»).

---

### 1.10 Campos nuevos que piden estos 9 síndromes (🆕)

1. `/cranial_nerves/II/visual_extinction` **con lado** (`{L,R}`): hoy no tiene lado y el parser pierde «izquierda».
2. Parafasias/jerga/neologismos (lenguaje): para Wernicke y para separar afasia de confusión.
3. Fenómeno de Bell y lagrimeo (VII): periférica.
4. Contexto meníngeo: fiebre, cefalea, fotofobia (no localizan, pero completan el síndrome).
5. Opcional: `motor/distribution` (proporcionada / braquial / crural / faciobraquial) para dictar «hemiparesia de predominio braquial» sin 11 grados.
6. Decisión ⚑ (no campo): ¿el preset VII «periférica» marca el cierre ocular débil? Hoy no.

---

## 2. Casos de libro: lista priorizada

**Qué se ejecutó.** 81 casos sintéticos de libro (`cases.mjs`), cada uno en dos variantes: `min` (solo lo que el clínico toca; lo demás «no explorado») y `conf` (lo mismo sobre exploración normal completa). Motor del repo en `d24e2d3`; resultados en `results.json` (ejecución del lote anterior, misma revisión del motor; no se repitió). Criterio automático: **OK** = top-1 correcto, `localized`, confianza ≥ 0,5; **incierto** = la estructura correcta aparece pero sin confianza o no en top-1; **incorrecto** = no aparece.

**Totales.** `conf`: 51 OK · 11 incierto · 19 incorrecto. `min`: 48 OK · 11 incierto · 22 incorrecto. 48 casos son OK en las dos variantes. Solo en `min` fallan B07 (Wallenberg mínimo), B18 (cerebeloso) y P08 (túnel carpiano), que pasan a OK con exploración completa. A esta lista se suma un hallazgo nuevo de este lote (hemiparesia sin reflejos, sección 1.2).

**Prioridad.** P0 = el motor da una respuesta **equivocada con confianza alta** (≥ 0,75) o el cuadro es frecuente o peligroso. P1 = no localiza algo que el libro localiza bien. P2 = incertidumbre aceptable o defendible; mejora de confianza o de avisos. Los «arreglos» son propuestas de MedBot ⚑, para NeuroAlgo y con validación clínica.

**Fuentes.** «vía buscador» = URL verificada con el buscador el 05-12-2026 (NCBI bloquea la descarga directa); «descargada» = leída completa. Sin URL verificada → «⚑ fuente pendiente».

### P0: equivocado con confianza alta, o frecuente

| # | Caso | Entrada (resumen) | Salida del motor (`conf`; `min` si difiere) | Esperado | Fuente | Veredicto | Arreglo propuesto |
|---|---|---|---|---|---|---|---|
| 1 | **Hemiparesia D sin reflejos** (lote 03, `syn9`) | 11 grupos D a MRC 4 (o 3), I a 5; sin ROT ni plantar | `multifocal`: raíces C6 + C8 + L4 D, 0,21 / 0,02 en `conf`; aviso `ACUTE_PHASE_UMN_MAY_BE_FLACCID` | Vía corticoespinal izquierda (SNC contralateral); como mínimo grueso «SNC izq.» | StatPearls *Lacunar Syndromes* https://www.statpearls.com/kb/viewarticle/44336/ (descargada); *Motor Neuron* https://www.ncbi.nlm.nih.gov/books/NBK554616/ (vía buscador) | ❌ incorrecto | Hemicuerpo ipsilateral brazo+pierna → hipótesis SNC contralateral; penalizar `multifocal` de ≥3 raíces si una lesión focal central lo explica todo |
| 2 | B18_cerebelo_R (`min`) | Dismetría, disdiadococinesia, talón-rodilla atáxico D | `min`: **`localized` LOC-BS-024 protuberancia línea media 0,95**; `conf`: OK, hemisferio cerebeloso D 0,66 | Hemisferio cerebeloso derecho | StatPearls *Cerebellar Dysfunction* https://www.ncbi.nlm.nih.gov/books/NBK562317/ (vía buscador) | ❌ en `min` (seguro y equivocado) | LOC-BS-024 no debe ganar sin signos de tronco; en `min`, «no explorado» no equivale a «normal» |
| 3 | B08_bulbar_medial_R (Dejerine) | Lengua desviada a la D con atrofia D + hemiparesia I sin cara + pérdida vibratoria/posicional I | `inconsistent_findings`; top-1 LOC-SUB-001 cápsula interna D 0,95 | Bulbo medial derecho (XII, pirámide, lemnisco medial) | StatPearls *Medial Medullary Syndrome* https://www.statpearls.com/point-of-care/24830 (vía buscador) | ❌ | Regla bulbar medial: XII periférico ipsilateral + piramidal contralateral sin cara + cordones posteriores contralaterales. La cápsula interna D explica la hemiparesia I, pero no la lengua desviada a la D con atrofia (XII periférico ipsilateral). El motor lo detecta (`inconsistent_findings`) y aun así mantiene 0,95 |
| 4 | B12_locked_in | Tetraplejía 0 + anartria + diplejía facial + parálisis bilateral de la mirada horizontal, consciente | `multifocal`; LOC-BS-023 fascículo del VI izq. 0,95 | Base de la protuberancia bilateral (basilar) | StatPearls *Locked-in Syndrome* https://www.ncbi.nlm.nih.gov/books/NBK559026/ (vía buscador) | ❌ | Regla de enclaustramiento (protuberancia ventral bilateral) que explique todo en una sola lesión; 🆕 campo «mirada vertical/parpadeo conservados» |
| 5 | B03_claude_R | III D completo + ataxia I, sin paresia | `multifocal`; LOC-CB-001 hemisferio cerebeloso I 0,85 | Tegmento mesencefálico dorsomedial D (fascículo del III + núcleo rojo/PCS) | Revisión de caso, PMC: https://pmc.ncbi.nlm.nih.gov/articles/PMC12334073/ (vía buscador: III ipsilateral + ataxia cerebelosa contralateral) ⚑ no es libro de texto | ❌ | Regla Claude (B02 Benedikt sí pasa: reutilizar su estructura, sin el componente de movimientos involuntarios) |
| 6 | S01b_transeccion_shock | Paraplejía 0, tono reducido, ROT 0 en piernas, brazos normales (sección T6 aguda) | `multifocal`; LOC-CE-001 cola de caballo 0,95 + `CONUS_CAUDA_IMAGING` | Médula T6 en shock medular | StatPearls *Spinal Shock* https://www.ncbi.nlm.nih.gov/books/NBK448163/ (vía buscador) | ❌ (peligroso: manda a buscar en la cola de caballo) | Si hay nivel sensitivo torácico o retención urinaria, priorizar médula; 🆕 campo «tiempo de evolución / agudo <48 h» para activar la hipótesis de shock |
| 7 | M03_LEMS | Debilidad proximal de piernas 4, ROT 1+/0, plantares flexores, sensibilidad normal, marcha anadeante | `localized` LOC-PNP-002 polineuropatía 0,95 | Unión neuromuscular presináptica | StatPearls *Lambert-Eaton* https://www.statpearls.com/kb/viewarticle/24011 (vía buscador) | ❌ | Sensibilidad normal + proximal + arreflexia → no polineuropatía; 🆕 campos «facilitación tras ejercicio» y «disautonomía (boca seca)» |
| 8 | M05_distrofia_miotonica | Diplejía facial + ptosis bilateral + debilidad distal y de cuello + atrofia de flexores de dedos, ROT 1+ | `localized` LOC-PNP-002 polineuropatía 0,95 | Músculo (distrofia miotónica, patrón facial + distal) | StatPearls *Myotonic Dystrophy* https://www.ncbi.nlm.nih.gov/books/NBK557446/ (vía buscador) | ❌ | Afectación facial/ptosis + sensibilidad normal → miopatía; 🆕 campo «miotonía (de prensión/percusión)» |
| 9 | P09_cubital_codo_L | Abducción de dedos 3, FCU y flexor cubital profundo 4, hipoestesia cubital + rama cutánea dorsal | `localized` LOC-RAD-018 raíz C8 0,95 + `UNEXPLAINED_FINDINGS` | Cubital izquierdo en el codo | StatPearls *Ulnar Nerve Entrapment* https://www.ncbi.nlm.nih.gov/books/NBK555929/ (vía buscador) | ❌ (P09b, con músculos comparadores C8 no cubitales, sí pasa) | Si la sensibilidad respeta el antebrazo medial (C8/T1) y el territorio es cubital puro, preferir el nervio; sugerir explorar el abductor corto del pulgar y el extensor del índice (C8 no cubital) |
| 10 | C05_conduccion | Fluente, comprende, no repite, anomia | `localized` LOC-CTX-003 temporal izq. 0,79 | Supramarginal / fascículo arcuato izquierdo | StatPearls *Conduction Aphasia* https://www.statpearls.com/articlelibrary/viewarticle/19832 (vía buscador); *Aphasia* https://ncbi.nlm.nih.gov/books/NBK559315 | ❌ | `aphasia_type=conduction` → parietal inferior (supramarginal) / arcuato; hoy cae en la plantilla de Wernicke |
| 11 | P15_erb_tronco_superior_R | Abducción y rotación externa del hombro 2, flexión del codo 2, supinación 3, bíceps y estilorradial 0, hipoestesia C5–C6, serrato respetado | `localized` LOC-RAD-016 raíz C6 0,66 + `UNEXPLAINED_FINDINGS` | Tronco superior del plexo braquial D | StatPearls *Brachial Plexus Injuries* https://www.ncbi.nlm.nih.gov/books/NBK482305/; *Erb Palsy* https://www.statpearls.com/point-of-care/21278 (vía buscador) | ❌ | C5+C6 con serrato (y romboides) respetados → postganglionar (tronco superior); 🆕 romboides (escápula dorsal) si no existe |
| 12 | B10_INO_bilateral | OIN D e I + nistagmo horizontal | `localized` FLM izq. 0,47 | FLM bilateral | StatPearls *Internuclear Ophthalmoplegia* https://www.ncbi.nlm.nih.gov/books/NBK441970/ (vía buscador; Merck: «puede ser unilateral o bilateral») | ❌ | Si `ino` está presente en ambos lados → hipótesis bilateral paramediana (línea media), no dos unilaterales al 0,47 |

### P1: no localiza lo que el libro localiza

| # | Caso | Entrada | Salida (`conf`) | Esperado | Fuente | Veredicto | Arreglo |
|---|---|---|---|---|---|---|---|
| 13 | C10_negligencia_aislada | Negligencia I visual | `undetermined` LOC-CRS-041 parietal D 0,19 | Parietal inferior / unión temporoparietal D | *Spatial Neglect* https://www.ncbi.nlm.nih.gov/books/NBK562184/ (vía buscador) | incierto | Ver 1.1: regla LOC-CTX propia; que extinción y desviación de la mirada *expliquen*, no resten |
| 14 | B16_horner_R | Miosis D, ptosis parcial D, anisocoria mayor en oscuridad | `undetermined` LOC-CRS-037, 0,12, `UNEXPLAINED_FINDINGS` | Vía oculosimpática D (1.ª, 2.ª o 3.ª neurona) | StatPearls *Horner Syndrome* (capítulo; vía buscador, ficha ResearchGate) https://www.researchgate.net/publication/325225874_Horner_Syndrome ⚑ (no se halló la URL de NCBI) | ❌ | Estructura `oculosympathetic.r` en el atlas; 🆕 anhidrosis (opcional) |
| 15 | P08b_STC_sensitivo (+ P08 en `min`) | Hipoestesia en territorio mediano D, abductor corto del pulgar 5 | `undetermined` SNP sin especificar D 0,35 (P08 `min`: `low_confidence` 0,50) | Mediano D en el carpo | ⚑ fuente pendiente (no se buscó en este lote) | ❌ (cuadro muy frecuente en consulta) | Mediano sensitivo puro con eminencia tenar respetada → carpo; P08c (cubital normal explorado) sí pasa: sugerir explorar cubital y C6 |
| 16 | C11_gerstmann | Gerstmann presente + agrafia | `undetermined` hemisferio izq. 0,43 | Giro angular izquierdo | StatPearls *Gerstmann Syndrome* https://www.ncbi.nlm.nih.gov/books/NBK519528/ (vía buscador) | ❌ | `cortical_signs/gerstmann=present` → ctx.l.angular (dominante) |
| 17 | C21_ataxia_hemiparesia | Pierna D 4, brazo D 5-, piramidal D, ataxia D desproporcionada | `undetermined` hemisferio cerebeloso D 0,00 | Brazo posterior de la cápsula interna o base de la protuberancia izq. | *Lacunar Syndromes* https://www.statpearls.com/kb/viewarticle/44336/ (descargada: «Ataxic-Hemiparesis… internal capsule or ventral pons») | ❌ | Ataxia + piramidal **del mismo lado** → lagunar contralateral, no cerebelo ipsilateral |
| 18 | B04_parinaud | Parálisis de la supraversión + nistagmo vertical + disociación luz-cerca | `undetermined` protuberancia línea media 0,06 | Mesencéfalo dorsal (pretecho) | StatPearls *Parinaud Syndrome* https://www.ncbi.nlm.nih.gov/books/NBK441892/ (vía buscador) | ❌ | Regla pretectal; 🆕 «nistagmo de convergencia-retracción» y «retracción palpebral (signo de Collier)» |
| 19 | B07_wallenberg_R_min (`min`) | Dolor/temperatura cara D + cuerpo I, Horner D, ataxia D, disfagia | `min`: `undetermined` 0,00; `conf`: OK bulbo lateral D 0,95 | Bulbo lateral D | ⚑ fuente pendiente en este lote | ❌ en `min` | Con el patrón `crossed` + Horner ipsilateral basta; no exigir normales confirmados |
| 20 | P16_axilar_R | Abducción del hombro 2, rotación externa 5, hipoestesia axilar | `undetermined` SNP D 0,14 | Nervio axilar D | StatPearls *Axillary Nerve Injury* https://statpearls.com/as/trauma/18059/ (vía buscador) | ❌ | Fila PN axilar (deltoides + parche del hombro, bíceps normal) |
| 21 | P17_femoral_L | Extensión de rodilla 2, flexión de cadera 4, aductores 5, rotuliano 0, safeno hipoestésico | `undetermined` 0,12 | Nervio femoral I | StatPearls *Femoral Nerve* (anatomía) https://www.ncbi.nlm.nih.gov/books/NBK556065/; Medscape *Femoral Mononeuropathy* https://emedicine.medscape.com/article/1141793-print (vía buscador) | ❌ | Fila PN femoral; aductores normales lo separan de L3–L4 |
| 22 | P18_toracico_largo_R | Escápula alada D, protracción 4 | `undetermined` raíz C6 0,06 | Nervio torácico largo D | StatPearls *Winging of the Scapula* https://www.ncbi.nlm.nih.gov/books/NBK541005/ (vía buscador) | ❌ | `scapular_winging` + serrato aislado → torácico largo |
| 23 | M01b_MG_ocular_sin_fatig | Ptosis bilateral asimétrica + diplopía horizontal, pupilas normales | `undetermined` 0,01 | Unión neuromuscular (sugerir fatigabilidad) | ⚑ fuente pendiente en este lote | ❌ | Ptosis + diplopía con pupilas respetadas → sugerir explorar `fatigability/*` (encaja con `DISCRIMINATE` de `06-engine-scaling-design.md`) |

### P2: incertidumbre aceptable; mejorar confianza o avisos

| # | Caso | Salida (`conf`) | Esperado | Fuente | Veredicto | Arreglo |
|---|---|---|---|---|---|---|
| 24 | C01_facial_central_R | `undetermined` corteza facial izq. 0,50, `HEIGHT_UNDETERMINED` | Vía corticobulbar izq., altura indeterminada | *Facial Nerve Palsy* https://www.ncbi.nlm.nih.gov/books/NBK549815/ (vía buscador) | incierto, honesto | Ninguno; con disociación automático-voluntaria sube a 0,79 |
| 25 | C08_anomia_aislada | `undetermined` temporal izq. 0,50 | Dominante, poco localizadora | *Aphasia* https://ncbi.nlm.nih.gov/books/NBK559315 | incierto, aceptable | Ninguno |
| 26 | C13_hemianopsia_ACP | `undetermined` pericalcarina izq. 0,34 | Corteza occipital izq. | StatPearls *Homonymous Hemianopsia* https://www.ncbi.nlm.nih.gov/books/NBK558929/ (vía buscador) | incierto (estructura correcta) | Respeto macular → subir occipital |
| 27 | C15 / C16 cuadrantanopsias | Meyer izq. / radiación parietal izq., 0,34 | Ídem | *Hemianopsia* https://www.ncbi.nlm.nih.gov/books/NBK562262/ (vía buscador) | incierto (estructura correcta) | Subir confianza si el resto es normal |
| 28 | C17_bitemporal | `undetermined` quiasma 0,19 | Quiasma | StatPearls *Bitemporal Hemianopsia* https://www.statpearls.com/point-of-care/18345 (vía buscador) | incierto (estructura correcta) | Patrón patognomónico: debería ser `localized` |
| 29 | C18_neuritis_optica | `undetermined` nervio óptico D 0,50 | Nervio óptico D | Pupilla, *Visual Pathway Lesions and Visual Field Defects* https://pupillalab.com/learn/visual-pathway-field-defects (vía buscador: «A lesion in front of the optic chiasm affects one eye») ⚑ no es libro de texto | incierto (estructura correcta) | DPAR + escotoma central monocular → `localized` |
| 30 | C19_balint | `low_confidence` parietal superior **izq.**, lado «bilateral», 0,50 | Parieto-occipital dorsal bilateral | StatPearls *Balint Syndrome* https://www.ncbi.nlm.nih.gov/books/NBK544347/ (vía buscador) | incierto | Atlas bilateral (hoy resalta solo el izquierdo) |
| 31 | B14_IV_R | `undetermined` IV D 0,04 | IV D (o núcleo troclear izq.) | StatPearls *Trochlear Nerve Palsy* https://www.ncbi.nlm.nih.gov/books/NBK565850/ (vía buscador) | incierto | 🆕 inclinación de la cabeza / Bielschowsky |
| 32 | B01c_weber_R_con_VI_erroneo | `multifocal` III fascículo D 0,65 | Mesencéfalo ventral D; el VI no encaja | ⚑ fuente pendiente en este lote | incierto (honesto) | La UI debería avisar de «ojo abajo y afuera» marcado como VI |

### Lo que ya funciona (48 casos OK en `min` y `conf`)

C02, C03 Broca, C04 Wernicke, C06, C07 ACM global, C09 ACM derecha, C12 ACA, C14 alexia sin agrafia, C20 lagunar motor pura, C22 tálamo sensitivo, B01/B01b Weber, B02 Benedikt, B05 Millard-Gubler, B06 Foville, B07b Wallenberg con paladar, B09 OIN D, B11 uno y medio, B13 III pupilar, B15 VI, B17 Bell, S01 sección T6, S02 Brown-Séquard, S03 cordón anterior, S04 centromedular, S05 siringomielia, S06 DCSA, S07 cono, S08 cola de caballo, S09 mielopatía cervical, P01–P07 radiculopatías C5–S1, P08c, P09b, P10 radial, P11 peroneo, P12 meralgia, P13 SGB, P14 PNP distal, M01 MG ocular, M02 MG generalizada, M04 miopatía proximal, M06 ELA.

### Los 10 huecos principales del lote

1. **Hemiparesia sin reflejos → radiculopatías multifocales** (motor; frecuente). Arreglo: sección 1.2.
2. **Respuestas equivocadas con confianza alta en tronco y cerebelo:** B18 `min` (protuberancia 0,95), B08 (cápsula 0,95), B12 (VI 0,95), B03 (cerebelo 0,85).
3. **Unión neuromuscular y músculo → polineuropatía 0,95** (LEMS, distrofia miotónica). Faltan discriminadores de sensibilidad normal y facial/ptosis.
4. **Shock medular → cola de caballo 0,95** (peligroso). Falta el contexto temporal 🆕.
5. **Mononeuropatías y plexo frecuentes:** cubital en el codo → C8 0,95, Erb → C6, axilar/femoral/torácico largo y túnel carpiano sensitivo sin localizar.
6. **Los signos acompañantes restan en vez de sumar** (heminegligencia: 0,19 → 0,00; cerebeloso `min`: 0,50 → 0,21). Las reglas no declaran lo que *explican*.
7. **Parser: «cerebellar» → parálisis facial (Bell)**, falso positivo por subcadena.
8. **Parser: los síndromes de una palabra no se expanden.** Piramidal, cerebeloso, meníngeo y hemiparesia preguntan sin opciones; Broca/Wernicke escriben solo `aphasia_type`; «Broca» y «Wernicke» sueltos no se reconocen.
9. **Parser: facial.** «Frente normal/conservada» y «afecta la frente» no desambiguan; «comisura desviada a la izquierda» marca el lado izquierdo débil (debería ser el derecho).
10. **Esquema/motor en hemihipoestesia y extinción:** `modalities` obligatorio y el motor lanza `TypeError` si falta; `includes_face` ausente se trata como «respeta la cara»; `II/visual_extinction` no tiene lado 🆕.

---

## 3. Resto del léxico

**Qué es.** Los 135 términos restantes de `lexicon/lexicon.mjs` (143 en total; los 8 que cubren los 9 síndromes prioritarios ya están en la sección 1). Para cada uno: término, inglés, variantes y abreviaturas (en **negrita**), ítems del esquema 0.3.0 a los que se expande (lado `R` por convención; `<5` = cualquier grado MRC por debajo de 5) y resultado del parser actual con todas las frases de dictado probadas (`lexicon/test-parser.mjs`, ejecutado de nuevo el 05-12-2026 sobre `d24e2d3`).

**Resultado global del parser** (143 términos, 317 frases): 56 términos ✅ (alguna frase escribe todos los ítems), 26 🟡 (alguna frase los propone a confirmar), 16 🟠 (parcial o pregunta), 45 ❌ (ninguna frase reconocida). Frases que se resuelven (✅ o 🟡): 131 de 317 (41 %).

**Lectura de la columna «Parser hoy»:** icono del mejor resultado del término · frases resueltas/probadas · resultado por frase. `(unparsed)` = el texto acaba en «sin leer»; `(pregunta)` = el parser pregunta sin rellenar.

**Choques de abreviaturas (⚑, el parser debe preguntar y no adivinar):** «HH» (hemianopsia homónima / hemihipoestesia), «HP» (hemiparesia / hipertensión pulmonar / historia previa), «Weber» (síndrome de Weber / prueba de Weber con diapasón), «Bell» (parálisis de Bell / fenómeno de Bell, y además casa dentro de «cerebellar»), «SM» (síndrome meníngeo / esclerosis múltiple), «afasia sensitiva» (abre también una pregunta de sensibilidad), «Wernicke» suelto (afasia / encefalopatía de Wernicke), «paresia facial…» (abre también «Paresia: indica los grupos…»).

Fuentes del léxico: las de las secciones 1 y 2 para los términos compartidos. ⚑ El resto de términos de esta sección **no tienen todavía URL verificada en este lote**: son vocabulario clínico estándar, pero se marcan como pendientes de fuente y de validación por neurólogo.

#### Pares craneales: VII

| Término (ES) | EN | Variantes / abreviaturas | Ítems (lado D por convención) | Parser hoy | Campo nuevo / ⚑ |
|---|---|---|---|---|---|
| **lagoftalmos** | lagophthalmos (incomplete eye closure) | no cierra el ojo, cierre palpebral incompleto | `/cranial_nerves/VII/eye_closure/R=weak` | ❌ 0/2: ❌ «lagoftalmos derecho» (unparsed); ❌ «no cierra bien el ojo derecho» (unparsed) |  |
| **hiperacusia** | hyperacusis | le molestan los ruidos de un oído | `/cranial_nerves/VII/hyperacusis/R=present` | ✅ 1/1: ✅ «hiperacusia derecha» |  |
| **disgeusia / ageusia de 2/3 anteriores** | loss of taste anterior two-thirds | pérdida del gusto | `/cranial_nerves/VII/taste_anterior/R=reduced\|absent` | 🟠 0/2: 🟠 «ageusia en dos tercios anteriores de la lengua derecha»; ❌ «disgeusia derecha» (unparsed) |  |
| **disociación automático-voluntaria** | automatic-voluntary (emotional) dissociation | sonríe simétrico pero no al pedírselo | `/cranial_nerves/VII/automatic_voluntary_dissociation/R=present` | ✅ 1/1: ✅ «disociación automático voluntaria facial derecha» |  |

#### III, IV, VI, pupilas, párpados y mirada

| Término (ES) | EN | Variantes / abreviaturas | Ítems (lado D por convención) | Parser hoy | Campo nuevo / ⚑ |
|---|---|---|---|---|---|
| **ptosis palpebral** | ptosis | párpado caído, cae el párpado, blefaroptosis | `/cranial_nerves/eyelids/ptosis/R=partial\|complete` | 🟡 2/3: 🟡 «ptosis derecha»; 🟡 «ptosis parcial derecha»; ❌ «párpado derecho caído» (unparsed) |  |
| **ojo abajo y afuera (parálisis del III)** ·síndrome | eye down and out (CN III palsy) | ojo desviado hacia abajo y afuera, exotropia con hipotropia, ojo en posición de abducción, **III par**, **MOC** | `/cranial_nerves/eom/cn3_palsy/R=partial\|complete` | ✅ 3/4: ❌ «ojo derecho abajo y afuera» (unparsed); 🟡 «parálisis del tercer par derecho»; 🟡 «paresia del III derecho»; ✅ «tercer par derecho completo» | 🆕 Posición del ojo en reposo (abajo-afuera / adentro / arriba / hipertropia), para no tener que traducir a nervio |
| **midriasis arreactiva** | fixed dilated pupil | pupila dilatada que no reacciona, pupila midriática, **PNR** | `/cranial_nerves/pupils/size/R=mydriatic`<br>`/cranial_nerves/pupils/light_reaction/R=nonreactive` | ✅ 1/2: ✅ «midriasis arreactiva derecha»; 🟠 «pupila derecha midriática arreactiva» |  |
| **pupilas isocóricas normorreactivas** | PERRLA | pupilas iguales y reactivas, **PICNR**, **PIR**, **PERRLA** | `/cranial_nerves/pupils/light_reaction/R=brisk` | ✅ 2/2: ✅ «PICNR»; ✅ «pupilas isocóricas normorreactivas» |  |
| **anisocoria** | anisocoria | pupilas desiguales | `/cranial_nerves/pupils/size/R=miotic` | 🟠 0/2: ❌ «anisocoria con pupila derecha más pequeña» (unparsed); 🟠 «anisocoria mayor en oscuridad» |  |
| **síndrome de Horner** ·síndrome | Horner syndrome | Claude Bernard-Horner, miosis y ptosis, **Sd. Horner** | `/cranial_nerves/pupils/size/R=miotic`<br>`/cranial_nerves/eyelids/ptosis/R=partial` | 🟡 1/3: ❌ «síndrome de Horner derecho» (unparsed); ❌ «Horner derecho» (unparsed); 🟡 «miosis y ptosis derechas» | 🆕 Anhidrosis facial (opcional) |
| **paresia del IV** | trochlear palsy | diplopía vertical que empeora al mirar abajo, inclina la cabeza, **IV par** | `/cranial_nerves/eom/cn4_palsy/R=present` | ✅ 2/3: ✅ «paresia del cuarto par derecho»; ✅ «paresia del IV derecho»; 🟠 «diplopía vertical» (pregunta) | 🆕 Test de Bielschowsky / inclinación cefálica (opcional) |
| **paresia del VI** | abducens palsy | no abduce, no lleva el ojo hacia afuera, ojo desviado hacia dentro, endotropia, **VI par**, **MOE** | `/cranial_nerves/eom/cn6_palsy/L=partial\|complete` | 🟡 2/4: 🟡 «paresia del sexto par izquierdo»; 🟡 «paresia del VI izquierdo»; ❌ «no abduce el ojo izquierdo» (unparsed); ❌ «limitación de la abducción del ojo izquierdo» (unparsed) |  |
| **oftalmoplejía internuclear** | internuclear ophthalmoplegia | no aduce el ojo derecho con nistagmo del izquierdo, déficit de aducción, **OIN**, **INO** | `/cranial_nerves/eom/ino/R=present` | 🟡 2/3: 🟡 «INO derecha»; 🟡 «oftalmoplejía internuclear derecha»; 🟠 «OIN derecha» (pregunta) |  |
| **síndrome del uno y medio** ·síndrome | one-and-a-half syndrome | uno y medio | `/cranial_nerves/eom/horizontal_gaze_palsy=R`<br>`/cranial_nerves/eom/ino/R=present` | ❌ 0/1: ❌ «síndrome del uno y medio derecho» (unparsed) |  |
| **parálisis de la mirada horizontal** | horizontal gaze palsy | no mira hacia la derecha | `/cranial_nerves/eom/horizontal_gaze_palsy=R` | ✅ 1/2: ✅ «parálisis de la mirada horizontal hacia la derecha»; ❌ «no dirige la mirada a la derecha» (unparsed) |  |
| **desviación oculocefálica / de la mirada** | gaze deviation (forced) | mira hacia la lesión, desviación conjugada, **DOC** | `/cranial_nerves/eom/gaze_deviation=L` | ✅ 1/3: ❌ «desviación oculocefálica a la izquierda» (unparsed); ✅ «desviación conjugada de la mirada a la izquierda»; ❌ «mira hacia la izquierda» (unparsed) |  |
| **parálisis de la supraversión / Parinaud** ·síndrome | upgaze palsy, dorsal midbrain (Parinaud) syndrome | no mira hacia arriba, síndrome de Parinaud, síndrome mesencefálico dorsal | `/cranial_nerves/eom/vertical_gaze_palsy=upgaze` | ✅ 1/3: ✅ «parálisis de la mirada vertical hacia arriba»; ❌ «síndrome de Parinaud» (unparsed); ❌ «no mira hacia arriba» (unparsed) | 🆕 Retracción palpebral (signo de Collier) y nistagmo de convergencia-retracción |
| **skew / desviación oblicua** | skew deviation | desviación vertical de los ojos | `/cranial_nerves/eom/skew_deviation=present` | ✅ 2/2: ✅ «skew deviation»; ✅ «desviación oblicua» |  |
| **nistagmo** | nystagmus | nistagmus, ojos que bailan, **Ny** | `/cranial_nerves/eom/nystagmus/present=present` | ✅ 3/3: ✅ «nistagmo horizontal con fase rápida a la izquierda»; ✅ «nistagmo evocado por la mirada»; ✅ «nistagmo vertical hacia abajo» |  |
| **diplopía** | diplopia | ve doble, visión doble | `/cranial_nerves/eom/diplopia=binocular_horizontal\|binocular_vertical` | 🟡 1/2: 🟡 «diplopía binocular horizontal»; ❌ «ve doble» (unparsed) |  |
| **defecto pupilar aferente relativo** | RAPD / Marcus Gunn pupil | pupila de Marcus Gunn, **DPAR**, **RAPD** | `/cranial_nerves/II/rapd=R` | ✅ 3/3: ✅ «DPAR derecho»; ✅ «defecto pupilar aferente relativo derecho»; ✅ «Marcus Gunn derecho» |  |
| **hemianopsia homónima** | homonymous hemianopia | no ve la mitad derecha, campimetría con hemianopsia, **HH**, **HHD**, **HHI** | `/cranial_nerves/II/visual_fields/pattern=homonymous_hemianopia`<br>`/cranial_nerves/II/visual_fields/hemifield=R` | ✅ 2/3: ✅ «hemianopsia homónima derecha»; 🟡 «HH derecha»; 🟠 «hemianopsia homónima derecha con respeto macular» |  |
| **cuadrantanopsia homónima superior** | superior homonymous quadrantanopia ("pie in the sky") | — | `/cranial_nerves/II/visual_fields/pattern=homonymous_superior_quadrantanopia` | ✅ 2/2: ✅ «cuadrantanopsia superior derecha»; ✅ «cuadrantanopsia homónima superior derecha» |  |
| **hemianopsia bitemporal** | bitemporal hemianopia | visión en túnel lateral | `/cranial_nerves/II/visual_fields/pattern=bitemporal_hemianopia` | ❌ 0/1: ❌ «hemianopsia bitemporal» (unparsed) |  |
| **amaurosis / pérdida visual monocular** | monocular vision loss | no ve por el ojo derecho, amaurosis fugax, **AV** | `/cranial_nerves/II/visual_fields/pattern=monocular_loss` | ❌ 0/2: ❌ «amaurosis del ojo derecho» (unparsed); ❌ «pérdida de visión monocular derecha» (unparsed) |  |
| **papiledema** | papilledema | edema de papila, papila borrada, **FO** | `/cranial_nerves/II/fundus/R=papilledema` | 🟡 1/2: ❌ «papiledema bilateral» (unparsed); 🟡 «edema de papila bilateral en el FO» |  |

#### V, VIII y IX–XII

| Término (ES) | EN | Variantes / abreviaturas | Ítems (lado D por convención) | Parser hoy | Campo nuevo / ⚑ |
|---|---|---|---|---|---|
| **hipoestesia facial** | facial numbness / hypoesthesia | acorchamiento de la cara, **V1 V2 V3** | `/cranial_nerves/V/sensation/light_touch/V2/R=hypo\|anesthesia` | 🟠 0/2: 🟠 «hipoestesia facial derecha» (pregunta); 🟠 «hipoalgesia en hemicara derecha» (pregunta) |  |
| **reflejo corneal abolido** | absent corneal reflex | — | `/cranial_nerves/V/corneal_reflex/R=absent\|reduced` | ✅ 2/2: ✅ «reflejo corneal abolido derecho»; ✅ «corneal disminuido derecho» |  |
| **hipoacusia** | hearing loss | sordera, oye menos | `/cranial_nerves/VIII/hearing/R=reduced\|absent` | 🟡 1/2: 🟡 «hipoacusia derecha»; 🟠 «Weber lateralizado a la izquierda» (pregunta) |  |
| **impulso cefálico patológico** | abnormal head impulse test (HIT) | sacada correctora, **HIT**, **HINTS** | `/cranial_nerves/VIII/head_impulse/R=abnormal` | ✅ 2/2: ✅ «head impulse positivo a la derecha»; ✅ «impulso cefálico patológico derecho» |  |
| **disfagia** | dysphagia | le cuesta tragar, se atraganta | `/cranial_nerves/IX_X/dysphagia=present` | ✅ 1/2: ✅ «disfagia»; ❌ «se atraganta con líquidos» (unparsed) |  |
| **disfonía** | dysphonia / hoarseness | ronquera, voz bitonal | `/cranial_nerves/IX_X/dysphonia=present` | ✅ 1/2: ✅ «disfonía»; ❌ «ronquera» (unparsed) |  |
| **úvula desviada** | uvula deviation | velo del paladar caído, signo de la cortina | `/cranial_nerves/IX_X/uvula_deviation=L` | ✅ 1/2: ✅ «úvula desviada a la izquierda»; 🟠 «paladar derecho que no eleva» (pregunta) |  |
| **lengua desviada** | tongue deviation | la lengua se va hacia la derecha, **XII** | `/cranial_nerves/XII/deviation=R` | ✅ 1/3: ✅ «lengua desviada a la derecha»; ❌ «desviación lingual derecha» (unparsed); ❌ «protrusión lingual hacia la derecha» (unparsed) |  |
| **fasciculaciones linguales** | tongue fasciculations | lengua que tiembla | `/cranial_nerves/XII/fasciculations=present` | ✅ 2/2: ✅ «fasciculaciones linguales»; ✅ «atrofia y fasciculaciones de la lengua» |  |

#### Lenguaje / cognición

| Término (ES) | EN | Variantes / abreviaturas | Ítems (lado D por convención) | Parser hoy | Campo nuevo / ⚑ |
|---|---|---|---|---|---|
| **afasia global** | global aphasia | afasia mixta | `/mental_status/language/aphasia_type=global` | ✅ 1/2: ✅ «afasia global»; 🟠 «afasia mixta» (pregunta) |  |
| **afasia de conducción** | conduction aphasia | no repite | `/mental_status/language/aphasia_type=conduction` | ✅ 1/2: ✅ «afasia de conducción»; ❌ «no repite frases» (unparsed) |  |
| **afasia transcortical motora** | transcortical motor aphasia | repite bien pero no habla, **ATM** | `/mental_status/language/aphasia_type=transcortical_motor` | ✅ 1/1: ✅ «afasia transcortical motora» |  |
| **afasia anómica / anomia** | anomic aphasia | no le sale el nombre de las cosas | `/mental_status/language/naming=impaired` | 🟠 0/3: ❌ «anomia» (unparsed); 🟠 «afasia anómica»; ❌ «disnomia» (unparsed) |  |
| **mutismo** | mutism | no habla nada | `/mental_status/language/fluency=mute` | ❌ 0/2: ❌ «mutismo» (unparsed); ❌ «mutista» (unparsed) |  |
| **alexia sin agrafia** ·síndrome | alexia without agraphia (pure alexia) | lee mal pero escribe bien | `/mental_status/language/reading=impaired`<br>`/mental_status/language/writing=intact` | ❌ 0/2: ❌ «alexia sin agrafia» (unparsed); ❌ «alexia pura» (unparsed) |  |
| **anosognosia** | anosognosia | no es consciente del déficit, niega la parálisis | `/mental_status/cortical_signs/anosognosia=present` | ✅ 1/2: ✅ «anosognosia»; ❌ «no reconoce su déficit» (unparsed) |  |
| **síndrome de Gerstmann** ·síndrome | Gerstmann syndrome | agrafia, acalculia, agnosia digital y desorientación derecha-izquierda | `/mental_status/cortical_signs/gerstmann=present` | ✅ 1/2: ✅ «síndrome de Gerstmann»; ❌ «acalculia y agnosia digital» (unparsed) | 🆕 Desglose de los 4 componentes (agrafia, acalculia, agnosia digital, desorientación D-I) |
| **apraxia ideomotora** | ideomotor apraxia | no sabe hacer gestos | `/mental_status/praxis/ideomotor=present` | ✅ 1/1: ✅ «apraxia ideomotora» |  |
| **apraxia del habla** | apraxia of speech | **AOS** | `/speech/apraxia_of_speech=present` | ✅ 1/1: ✅ «apraxia del habla» |  |
| **síndrome de Bálint** ·síndrome | Balint syndrome | simultanagnosia, ataxia óptica y apraxia oculomotora | `/mental_status/visuospatial/simultanagnosia=present` | ✅ 2/2: ✅ «síndrome de Bálint»; ✅ «simultanagnosia» |  |
| **prosopagnosia** | prosopagnosia | no reconoce caras | `/mental_status/visuospatial/prosopagnosia=present` | ✅ 1/2: ✅ «prosopagnosia»; ❌ «no reconoce caras» (unparsed) |  |
| **abulia** | abulia | apático, no tiene iniciativa | `/mental_status/executive/abulia=present` | ✅ 2/2: ✅ «abulia»; ✅ «apatía» |  |
| **reflejos de liberación frontal** | frontal release signs | reflejo de prensión, grasping, palmomentoniano, hociqueo | `/reflexes/frontal_release/grasp/R=present` | ✅ 1/3: ✅ «grasping derecho»; 🟠 «reflejo palmomentoniano derecho»; 🟠 «reflejo de hociqueo» |  |
| **nivel de conciencia** | level of consciousness | consciente, somnoliento, estuporoso, en coma, **GCS**, **O&A x3** | `/mental_status/consciousness=alert\|drowsy` | ✅ 2/3: ✅ «consciente orientado y colaborador»; ✅ «somnoliento»; 🟠 «GCS 8» |  |

#### Habla

| Término (ES) | EN | Variantes / abreviaturas | Ítems (lado D por convención) | Parser hoy | Campo nuevo / ⚑ |
|---|---|---|---|---|---|
| **disartria** | dysarthria | habla arrastrada, habla gangosa, habla escandida | `/speech/dysarthria=present` | ✅ 2/3: ✅ «disartria»; ❌ «habla escandida» (unparsed); ✅ «disartria flácida» |  |
| **anartria** | anarthria | no articula | `/speech/dysarthria=present` | ❌ 0/1: ❌ «anartria» (unparsed) | 🆕 Gravedad de la disartria (leve/moderada/anartria) |

#### Motor

| Término (ES) | EN | Variantes / abreviaturas | Ítems (lado D por convención) | Parser hoy | Campo nuevo / ⚑ |
|---|---|---|---|---|---|
| **hemiplejía** ·síndrome | hemiplegia | no mueve el lado derecho, **HPL** | `/motor/groups/elbow_flexion/R=0` | 🟠 0/2: 🟠 «hemiplejía derecha» (pregunta); 🟠 «hemiplejia izquierda» (pregunta) |  |
| **paraparesia / paraplejía** ·síndrome | paraparesis / paraplegia | no mueve las piernas, **MMII** | `/motor/groups/hip_flexion/R=<5`<br>`/motor/groups/hip_flexion/L=<5` | 🟡 1/3: 🟡 «paraparesia 3/5 en MMII»; 🟠 «paraplejía» (pregunta); ❌ «paraparesia espástica» (unparsed) |  |
| **tetraparesia** ·síndrome | tetraparesis / quadriparesis | cuadriparesia, tetraplejía | `/motor/groups/elbow_flexion/R=<5`<br>`/motor/groups/hip_flexion/L=<5` | 🟠 0/2: 🟠 «tetraparesia 4/5» (pregunta); 🟠 «tetraplejía» (pregunta) |  |
| **monoparesia crural** ·síndrome | leg monoparesis | flojera de la pierna, **MID**, **MII** | `/motor/groups/hip_flexion/R=<5` | 🟡 1/2: 🟠 «monoparesia crural derecha» (pregunta); 🟡 «paresia del MID 4/5» |  |
| **paresia braquial** ·síndrome | arm weakness | flojera del brazo, **MSD**, **MSI**, **MMSS** | `/motor/groups/elbow_flexion/R=<5` | 🟡 1/2: 🟡 «paresia del MSD 3/5»; ❌ «debilidad del brazo derecho» (unparsed) |  |
| **claudicación en Barré / Mingazzini** | pronator drift / Barré, Mingazzini | claudica en maniobras antigravitatorias, se le cae el brazo | `/motor/maintenance/arm/R=pronator_drift\|downward_drift` | ✅ 3/4: ✅ «Barré positivo derecho»; ✅ «claudica en Barré el brazo derecho»; 🟠 «Mingazzini positivo derecho»; 🟡 «pronación del brazo derecho» |  |
| **pie caído** ·síndrome | foot drop | arrastra el pie, marcha en estepaje | `/motor/groups/ankle_dorsiflexion/L=<5` | ❌ 0/3: ❌ «pie caído izquierdo» (unparsed); ❌ «steppage izquierdo» (unparsed); ❌ «no camina de talones con el pie izquierdo» (unparsed) |  |
| **mano caída** ·síndrome | wrist drop | mano péndula, no levanta la muñeca | `/motor/groups/wrist_extension/R=<5`<br>`/motor/groups/finger_extension/R=<5` | ❌ 0/2: ❌ «mano caída derecha» (unparsed); ❌ «mano péndula derecha» (unparsed) |  |
| **mano en garra** ·síndrome | claw hand | garra cubital | `/motor/groups/finger_abduction/L=<5` | ❌ 0/3: ❌ «mano en garra izquierda» (unparsed); ❌ «garra cubital izquierda» (unparsed); ❌ «Froment positivo izquierdo» (unparsed) | 🆕 Signo de Froment |
| **atrofia muscular** | muscle wasting | amiotrofia, pérdida de masa | `/motor/atrophy/finger_abduction/R=present` | ❌ 0/2: ❌ «atrofia de interóseos derechos» (unparsed); ❌ «amiotrofia de la eminencia tenar derecha» (unparsed) |  |
| **fasciculaciones** | fasciculations | le tiemblan los músculos | `/motor/fasciculations/knee_extension/R=present` | ❌ 0/2: ❌ «fasciculaciones en cuádriceps derecho» (unparsed); ❌ «fasciculaciones generalizadas» (unparsed) |  |
| **espasticidad** | spasticity | navaja, tono aumentado, **Ashworth** | `/motor/tone/lower_limb/R=spastic` | ✅ 1/3: ❌ «espasticidad en MID» (unparsed); ✅ «tono espástico en la pierna derecha»; 🟠 «Ashworth 2 en pierna derecha» |  |
| **rigidez en rueda dentada** | cogwheel rigidity | rigidez, tubo de plomo | `/motor/tone/upper_limb/R=rigid_cogwheel\|rigid_leadpipe` | ❌ 0/2: ❌ «rigidez en rueda dentada derecha» (unparsed); ❌ «rigidez en tubo de plomo» (unparsed) |  |
| **hipotonía** | hypotonia | flácido, tono bajo | `/motor/tone/upper_limb/R=reduced` | ❌ 0/2: ❌ «hipotonía del brazo derecho» (unparsed); ❌ «flacidez» (unparsed) |  |
| **escápula alada** | scapular winging | — | `/motor/scapular_winging/R=present` | ✅ 1/1: ✅ «escápula alada derecha» |  |
| **fatigabilidad** | fatigability | empeora con el esfuerzo, ptosis fatigable, test del hielo, **MG** | `/fatigability/ptosis/R=present` | 🟡 1/3: 🟡 «ptosis fatigable»; 🟠 «fatigabilidad en la mirada sostenida» (pregunta); ❌ «debilidad fatigable proximal» (unparsed) |  |
| **temblor de reposo** | rest tremor | temblor parkinsoniano, cuenta monedas | — (sin ítem) | ❌ 0/1: ❌ «temblor de reposo en mano derecha» (unparsed) | 🆕 Movimientos anormales (temblor de reposo/postural/acción, corea, distonía, mioclonías, balismo, asterixis) |
| **hemibalismo / corea** | hemiballismus / chorea | movimientos bruscos de un lado | — (sin ítem) | ❌ 0/2: ❌ «hemibalismo izquierdo» (unparsed); ❌ «corea» (unparsed) | 🆕 Movimientos anormales |
| **miotonía** | myotonia (grip/percussion) | no puede soltar la mano, miotonía de percusión, **DM1** | — (sin ítem) | 🟠 0/2: 🟠 «miotonía de prensión» (pregunta); ❌ «miotonía de percusión en la eminencia tenar» (unparsed) | 🆕 Miotonía (prensión/percusión) — sin ella no se localiza la distrofia miotónica |
| **facilitación post-ejercicio** | post-exercise facilitation (LEMS) | mejora la fuerza tras contraer, reflejos que aparecen tras ejercicio, **LEMS**, **SMLE** | — (sin ítem) | ❌ 0/2: ❌ «facilitación postejercicio de los reflejos» (unparsed); ❌ «Lambert-Eaton» (unparsed) | 🆕 Facilitación post-ejercicio + síntomas autonómicos (boca seca) |

#### Reflejos

| Término (ES) | EN | Variantes / abreviaturas | Ítems (lado D por convención) | Parser hoy | Campo nuevo / ⚑ |
|---|---|---|---|---|---|
| **reflejos osteotendinosos** | deep tendon reflexes | reflejos, reflejos musculares profundos, **ROT**, **RMP**, **DTR** | `/reflexes/deep_tendon/biceps/R=2+\|3+\|0\|1+` | 🟡 3/5: 🟡 «ROT simétricos»; 🟡 «ROT vivos en hemicuerpo derecho»; 🟡 «ROT abolidos»; ❌ «arreflexia generalizada» (unparsed); 🟠 «hiporreflexia aquílea bilateral» |  |
| **hiperreflexia** | hyperreflexia | reflejos exaltados, reflejos vivos, policinéticos, **ROT +++** | `/reflexes/deep_tendon/patellar/R=3+\|4+` | 🟡 2/3: ❌ «hiperreflexia derecha» (unparsed); 🟡 «ROT exaltados en MMII»; 🟡 «reflejos +++ en el lado derecho» |  |
| **arreflexia** | areflexia | reflejos abolidos, **ROT 0** | `/reflexes/deep_tendon/achilles/R=0` | 🟡 1/3: ❌ «arreflexia generalizada» (unparsed); 🟡 «aquíleos abolidos»; 🟠 «rotulianos abolidos» (pregunta) |  |
| **Babinski** | Babinski sign / extensor plantar | reflejo cutáneo plantar extensor, planta extensora, **RCP ext.**, **RCP** | `/reflexes/plantar/R/response=extensor` | ✅ 3/4: ✅ «Babinski derecho»; ✅ «RCP extensor derecho»; ✅ «reflejo cutáneo plantar extensor derecho»; 🟠 «RCP flexor bilateral» |  |
| **Hoffmann** | Hoffmann sign | Trömner | `/reflexes/pyramidal_signs/hoffmann/R=present` | ✅ 2/3: ✅ «Hoffmann derecho»; ✅ «Hoffmann positivo bilateral»; ❌ «Trömner positivo derecho» (unparsed) |  |
| **clonus** | clonus | clono, clonus agotable, clonus inagotable | `/reflexes/clonus/ankle/R/state=sustained\|unsustained` | ✅ 1/2: ✅ «clonus aquíleo inagotable derecho»; 🟠 «clono rotuliano derecho» (pregunta) |  |
| **reflejo mandibular exaltado** | brisk jaw jerk | maseterino vivo | `/reflexes/jaw_jerk=3+\|4+` | ✅ 2/2: 🟡 «reflejo mandibular exaltado»; ✅ «maseterino vivo» |  |
| **reflejo anal / bulbocavernoso abolido** | absent anal wink / bulbocavernosus | guiño anal, **BCR** | `/reflexes/superficial/anal/R=absent` | 🟡 1/2: 🟡 «reflejo anal abolido»; 🟠 «reflejo bulbocavernoso ausente» (pregunta) |  |
| **reflejos cutaneoabdominales abolidos** | absent abdominal reflexes | **RCA** | `/reflexes/superficial/abdominal_upper/R=absent` | ❌ 0/2: ❌ «cutaneoabdominales abolidos» (unparsed); ❌ «reflejos abdominales abolidos» (unparsed) |  |

#### Sensibilidad

| Término (ES) | EN | Variantes / abreviaturas | Ítems (lado D por convención) | Parser hoy | Campo nuevo / ⚑ |
|---|---|---|---|---|---|
| **nivel sensitivo** | sensory level | nivel, **NS** | `/sensory/level/pain_temp/R=T6\|T10\|T8` | 🟡 3/3: 🟡 «nivel sensitivo T6»; 🟡 «nivel sensitivo D10»; 🟡 «nivel termoalgésico en T8» |  |
| **anestesia en silla de montar** | saddle anesthesia | no siente al limpiarse, hipoestesia perineal, **S3-S5** | `/sensory/patterns/saddle/side=bilateral` | 🟡 1/2: 🟡 «anestesia en silla de montar»; 🟠 «hipoestesia perianal» (pregunta) |  |
| **hipoestesia en guante y calcetín** | stocking-glove sensory loss | en calcetín, en bota | `/sensory/patterns/stocking_glove/side=bilateral` | 🟡 1/2: 🟡 «hipoestesia en guante y calcetín»; 🟠 «hipoestesia distal en calcetín» (pregunta) |  |
| **pérdida suspendida / en esclavina** | suspended (cape) sensory loss | en chaleco, en capa | `/sensory/patterns/suspended/side=bilateral` | 🟡 1/2: 🟡 «hipoalgesia suspendida en esclavina de C4 a T2»; ❌ «termoanalgesia en capa» (unparsed) |  |
| **disociación termoalgésica** | dissociated sensory loss | pierde dolor y temperatura pero no el tacto | `/sensory/overall/pain_temp=abnormal` | 🟡 1/2: 🟡 «disociación termoalgésica»; 🟠 «pérdida termoalgésica con tacto conservado» |  |
| **apalestesia / pérdida de vibración** | loss of vibration sense | no nota el diapasón | `/sensory/overall/vibration=abnormal` | 🟡 1/3: ❌ «apalestesia en MMII» (unparsed); ❌ «hipopalestesia distal» (unparsed); 🟡 «vibratoria abolida en pies» |  |
| **artrocinética alterada** | impaired joint position sense | batiestesia alterada, no sabe dónde tiene el dedo | `/sensory/overall/proprioception=abnormal` | 🟡 1/2: 🟡 «artrocinética abolida en pies»; ❌ «batiestesia alterada en MMII» (unparsed) |  |
| **astereognosia / agrafestesia** | astereognosis / agraphesthesia | no reconoce objetos con la mano | `/sensory/cortical/stereognosis/R=impaired` | ❌ 0/2: ❌ «astereognosia derecha» (unparsed); ❌ «agrafestesia derecha» (unparsed) |  |
| **hipoestesia en territorio del mediano** | median-territory sensory loss | dedos 1-3 dormidos, parestesias nocturnas en la mano, **STC** | `/sensory/regions/light_touch/n.median/R=hypo` | 🟡 1/2: 🟡 «hipoestesia en territorio del mediano derecho»; 🟠 «parestesias en los tres primeros dedos de la mano derecha» (pregunta) |  |
| **Tinel / Phalen** | Tinel / Phalen sign | — | — (sin ítem) | ❌ 0/2: ❌ «Tinel positivo en carpo derecho» (unparsed); ❌ «Phalen positivo derecho» (unparsed) | 🆕 Maniobras provocativas (Tinel, Phalen, Spurling, Lasègue/Bragard, Lhermitte) |
| **Lasègue** | straight leg raise (Lasègue) | elevación de la pierna recta, **SLR** | — (sin ítem) | ❌ 0/1: ❌ «Lasègue positivo izquierdo a 40 grados» (unparsed) | 🆕 Maniobras radiculares |
| **Lhermitte** | Lhermitte sign | calambre al flexionar el cuello | — (sin ítem) | ❌ 0/1: ❌ «signo de Lhermitte» (unparsed) | 🆕 Lhermitte |

#### Coordinación / marcha

| Término (ES) | EN | Variantes / abreviaturas | Ítems (lado D por convención) | Parser hoy | Campo nuevo / ⚑ |
|---|---|---|---|---|---|
| **dismetría** | dysmetria | dedo-nariz torpe, se pasa, **DN**, **TR** | `/coordination/finger_nose/R=dysmetria` | ✅ 2/3: ✅ «dismetría derecha»; ✅ «dedo nariz dismétrico derecho»; 🟠 «talón rodilla atáxico derecho» |  |
| **disdiadococinesia** | dysdiadochokinesia | — | `/coordination/rapid_alternating/R=dysdiadochokinesia` | ✅ 1/1: ✅ «disdiadococinesia derecha» |  |
| **temblor intencional** | intention tremor | — | `/coordination/finger_nose/R=intention_tremor` | ❌ 0/1: ❌ «temblor intencional derecho» (unparsed) |  |
| **ataxia de tronco** | truncal ataxia | no se sostiene sentado | `/coordination/truncal_ataxia=present` | ✅ 1/2: ❌ «ataxia troncular» (unparsed); ✅ «ataxia de tronco» |  |
| **Romberg** | Romberg sign | — | `/gait/romberg/result=positive\|negative` | ✅ 2/3: ✅ «Romberg positivo»; ✅ «Romberg negativo»; 🟠 «Romberg con caída hacia la derecha» |  |
| **marcha atáxica** | ataxic gait | marcha de borracho, aumenta la base | `/gait/pattern=cerebellar_ataxic\|sensory_ataxic` | ✅ 2/2: 🟡 «marcha atáxica»; ✅ «marcha con aumento de base» |  |
| **marcha en tándem** | tandem gait | no camina en línea | `/gait/tandem=impaired\|unable` | ✅ 2/2: ✅ «tándem imposible»; 🟡 «no realiza tándem» |  |
| **marcha parkinsoniana** | parkinsonian gait | a pasitos, festinante | `/gait/pattern=parkinsonian` | ✅ 2/2: ✅ «marcha parkinsoniana»; ✅ «marcha a pequeños pasos» |  |
| **marcha de pato / anadeante** | waddling gait | Trendelenburg | `/gait/pattern=waddling` | ✅ 2/2: ✅ «marcha anadeante»; 🟡 «marcha de pato» |  |
| **marcha en segador / hemiparética** | hemiparetic (circumducting) gait | marcha en guadaña | `/gait/pattern=hemiparetic` | ✅ 2/2: ✅ «marcha hemiparética»; ✅ «marcha en segador» |  |
| **lateropulsión** | lateropulsion | se va hacia un lado | `/gait/lateropulsion=R` | ✅ 1/1: ✅ «lateropulsión a la derecha» |  |

#### Meníngeos / esfínteres

| Término (ES) | EN | Variantes / abreviaturas | Ítems (lado D por convención) | Parser hoy | Campo nuevo / ⚑ |
|---|---|---|---|---|---|
| **rigidez de nuca** | nuchal rigidity | cuello rígido, **Sd. meníngeo** | `/meningeal/nuchal_rigidity=present\|absent` | ✅ 2/3: ✅ «rigidez de nuca»; 🟡 «signos meníngeos negativos»; 🟠 «Kernig y Brudzinski positivos» |  |
| **retención urinaria** | urinary retention | globo vesical, no orina | `/sphincters/bladder=retention` | ❌ 0/2: ❌ «retención urinaria» (unparsed); ❌ «globo vesical» (unparsed) |  |
| **tono anal disminuido** | reduced anal tone | esfínter laxo, **TR (tacto rectal) ⚑** | `/sphincters/anal_tone=reduced\|absent` | ✅ 1/2: ✅ «tono anal disminuido»; 🟠 «esfínter anal hipotónico» (pregunta) |  |

#### Otros síndromes de una palabra (no prioritarios)

| Término (ES) | EN | Variantes / abreviaturas | Ítems (lado D por convención) | Parser hoy | Campo nuevo / ⚑ |
|---|---|---|---|---|---|
| **síndrome de Weber** ·síndrome | Weber syndrome | III con hemiparesia contralateral | `/cranial_nerves/eom/cn3_palsy/R=partial\|complete`<br>`/cranial_nerves/eyelids/ptosis/R=partial\|complete`<br>`/motor/groups/elbow_flexion/L=<5` | 🟠 0/2: 🟠 «síndrome de Weber derecho» (pregunta); 🟠 «Weber derecho» (pregunta) | ⚑ «Weber» choca con la prueba de Weber del VIII (diapasón): el parser debe preguntar |
| **síndrome de Benedikt** ·síndrome | Benedikt syndrome | — | `/cranial_nerves/eom/cn3_palsy/R=partial\|complete`<br>`/coordination/finger_nose/L=intention_tremor\|dysmetria` | ❌ 0/1: ❌ «síndrome de Benedikt derecho» (unparsed) |  |
| **síndrome de Millard-Gubler** ·síndrome | Millard-Gubler syndrome | — | `/cranial_nerves/eom/cn6_palsy/R=partial\|complete`<br>`/cranial_nerves/VII/forehead/R=weak`<br>`/motor/groups/elbow_flexion/L=<5` | ❌ 0/1: ❌ «síndrome de Millard-Gubler derecho» (unparsed) |  |
| **síndrome de Foville** ·síndrome | Foville syndrome | — | `/cranial_nerves/eom/horizontal_gaze_palsy=R`<br>`/cranial_nerves/VII/forehead/R=weak`<br>`/motor/groups/elbow_flexion/L=<5` | ❌ 0/1: ❌ «síndrome de Foville derecho» (unparsed) |  |
| **síndrome de Wallenberg** ·síndrome | Wallenberg / lateral medullary syndrome | síndrome bulbar lateral, infarto bulbar lateral, PICA, **ACIP / PICA** | `/cranial_nerves/V/sensation/pain_temp/V2/R=hypo`<br>`/sensory/patterns/hemibody/side=L`<br>`/cranial_nerves/pupils/size/R=miotic`<br>`/coordination/finger_nose/R=dysmetria`<br>`/cranial_nerves/IX_X/dysphagia=present` | ❌ 0/2: ❌ «síndrome de Wallenberg derecho» (unparsed); ❌ «síndrome bulbar lateral derecho» (unparsed) |  |
| **síndrome bulbar medial (Dejerine)** ·síndrome | medial medullary (Dejerine) syndrome | — | `/cranial_nerves/XII/deviation=R`<br>`/motor/groups/elbow_flexion/L=<5` | ❌ 0/2: ❌ «síndrome bulbar medial derecho» (unparsed); ❌ «síndrome de Dejerine derecho» (unparsed) |  |
| **síndrome de enclaustramiento** ·síndrome | locked-in syndrome | locked-in, cautiverio, **LIS** | `/motor/groups/elbow_flexion/R=0`<br>`/motor/groups/elbow_flexion/L=0`<br>`/cranial_nerves/eom/horizontal_gaze_palsy=bilateral`<br>`/speech/dysarthria=present` | ❌ 0/2: ❌ «síndrome de enclaustramiento» (unparsed); ❌ «locked in» (unparsed) | 🆕 Movimientos verticales/parpadeo conservados (para separarlo del coma) |
| **síndrome de Brown-Séquard** ·síndrome | Brown-Séquard (hemicord) syndrome | hemisección medular, **BS** | `/motor/groups/hip_flexion/R=<5`<br>`/sensory/overall/proprioception=abnormal`<br>`/sensory/level/pain_temp/L=T12` | ❌ 0/2: ❌ «síndrome de Brown-Séquard derecho» (unparsed); ❌ «hemisección medular derecha T10» (unparsed) |  |
| **síndrome medular anterior** ·síndrome | anterior cord syndrome | síndrome de la arteria espinal anterior, **AEA** | `/motor/groups/hip_flexion/R=<5`<br>`/sensory/overall/pain_temp=abnormal`<br>`/sensory/overall/vibration=normal` | ❌ 0/2: ❌ «síndrome medular anterior» (unparsed); ❌ «síndrome de la arteria espinal anterior» (unparsed) |  |
| **síndrome centromedular** ·síndrome | central cord syndrome | siringomielia | `/motor/groups/finger_flexion/R=<5`<br>`/sensory/patterns/suspended/side=bilateral` | ❌ 0/2: ❌ «síndrome centromedular» (unparsed); ❌ «siringomielia cervical» (unparsed) |  |
| **sección medular completa** ·síndrome | complete spinal cord transection | mielopatía transversa, mielitis transversa, **LME** | `/motor/groups/hip_flexion/R=0`<br>`/sensory/level/light_touch/R=T6` | ❌ 0/2: ❌ «sección medular completa a nivel T6» (unparsed); ❌ «mielitis transversa T6» (unparsed) |  |
| **degeneración combinada subaguda** ·síndrome | subacute combined degeneration | déficit de B12 medular, **DCSA** | `/sensory/overall/vibration=abnormal`<br>`/reflexes/plantar/R/response=extensor` | ❌ 0/1: ❌ «degeneración combinada subaguda» (unparsed) |  |
| **síndrome del cono medular** ·síndrome | conus medullaris syndrome | — | `/sensory/patterns/saddle/side=bilateral`<br>`/sphincters/bladder=retention` | ❌ 0/1: ❌ «síndrome del cono medular» (unparsed) |  |
| **síndrome de cola de caballo** ·síndrome | cauda equina syndrome | **SCC ⚑** | `/sensory/patterns/saddle/side=bilateral`<br>`/sphincters/bladder=retention`<br>`/reflexes/deep_tendon/achilles/R=0` | ❌ 0/2: ❌ «síndrome de cola de caballo» (unparsed); ❌ «cola de caballo» (unparsed) |  |
| **radiculopatía C7** ·síndrome | C7 radiculopathy | cervicobraquialgia C7 | `/motor/groups/elbow_extension/R=<5`<br>`/reflexes/deep_tendon/triceps/R=0\|1+`<br>`/sensory/regions/light_touch/C7/R=hypo` | ❌ 0/2: ❌ «radiculopatía C7 derecha» (unparsed); ❌ «cervicobraquialgia C7 derecha» (unparsed) |  |
| **radiculopatía L5** ·síndrome | L5 radiculopathy | ciática L5, lumbociática | `/motor/groups/hallux_extension/L=<5`<br>`/sensory/regions/light_touch/L5/L=hypo` | ❌ 0/2: ❌ «radiculopatía L5 izquierda» (unparsed); ❌ «lumbociática L5 izquierda» (unparsed) |  |
| **radiculopatía S1** ·síndrome | S1 radiculopathy | ciática S1 | `/motor/groups/ankle_plantarflexion/L=<5`<br>`/reflexes/deep_tendon/achilles/L=0` | 🟠 0/2: ❌ «radiculopatía S1 izquierda» (unparsed); 🟠 «ciática S1 izquierda con aquíleo abolido» |  |
| **túnel carpiano** ·síndrome | carpal tunnel syndrome | manos dormidas por la noche, **STC**, **CTS** | `/sensory/regions/light_touch/n.median/R=hypo`<br>`/motor/groups/thumb_abduction/R=<5` | ❌ 0/2: ❌ «síndrome del túnel carpiano derecho» (unparsed); ❌ «STC derecho» (unparsed) |  |
| **neuropatía cubital en el codo** ·síndrome | ulnar neuropathy at the elbow | atrapamiento cubital, **NCC ⚑** | `/motor/groups/finger_abduction/L=<5`<br>`/sensory/regions/light_touch/n.ulnar/L=hypo` | ❌ 0/2: ❌ «neuropatía cubital izquierda en el codo» (unparsed); ❌ «atrapamiento del cubital izquierdo» (unparsed) |  |
| **parálisis del radial** ·síndrome | radial nerve palsy (Saturday night) | parálisis del sábado noche, parálisis de los amantes | `/motor/groups/wrist_extension/R=<5`<br>`/motor/groups/finger_extension/R=<5` | ❌ 0/2: ❌ «parálisis del radial derecho» (unparsed); ❌ «parálisis del sábado noche derecha» (unparsed) |  |
| **parálisis del peroneo** ·síndrome | common peroneal (fibular) neuropathy | ciático poplíteo externo, CPE, pie caído por cruzar las piernas, **CPE** | `/motor/groups/ankle_dorsiflexion/L=<5`<br>`/motor/groups/ankle_eversion/L=<5` | 🟠 0/2: 🟠 «paresia del peroneo común izquierdo» (pregunta); ❌ «parálisis del CPE izquierdo» (unparsed) |  |
| **meralgia parestésica** ·síndrome | meralgia paresthetica | femorocutáneo | `/sensory/regions/light_touch/n.lateral_femoral_cutaneous/L=hypo` | 🟠 0/1: 🟠 «meralgia parestésica izquierda» (pregunta) |  |
| **síndrome de Guillain-Barré** ·síndrome | Guillain-Barré syndrome / AIDP | polirradiculoneuritis aguda, **SGB**, **GBS**, **PDIA**, **AIDP** | `/motor/groups/hip_flexion/R=<5`<br>`/reflexes/deep_tendon/patellar/R=0` | 🟠 0/3: 🟠 «síndrome de Guillain Barré» (pregunta); ❌ «SGB» (unparsed); 🟠 «tetraparesia arrefléxica» (pregunta) |  |
| **polineuropatía** ·síndrome | polyneuropathy | neuropatía diabética, **PNP** | `/sensory/patterns/stocking/side=bilateral`<br>`/reflexes/deep_tendon/achilles/R=0` | 🟠 0/2: 🟠 «polineuropatía sensitiva distal» (pregunta); ❌ «PNP diabética» (unparsed) |  |
| **miastenia gravis** ·síndrome | myasthenia gravis | miastenia, **MG** | `/fatigability/ptosis/R=present`<br>`/fatigability/diplopia=present` | ❌ 0/2: ❌ «miastenia gravis» (unparsed); ❌ «miastenia ocular» (unparsed) |  |
| **miopatía proximal** ·síndrome | proximal myopathy | no se levanta de la silla, Gowers | `/motor/groups/hip_flexion/R=<5`<br>`/motor/groups/shoulder_abduction/R=<5` | ❌ 0/2: ❌ «debilidad proximal simétrica» (unparsed); ❌ «signo de Gowers» (unparsed) | 🆕 Signo de Gowers / levantarse de la silla |
| **esclerosis lateral amiotrófica** ·síndrome | amyotrophic lateral sclerosis | enfermedad de motoneurona, **ELA**, **ALS**, **EMN** | `/motor/fasciculations/knee_extension/R=present`<br>`/reflexes/plantar/R/response=extensor` | ❌ 0/2: ❌ «ELA» (unparsed); ❌ «enfermedad de motoneurona» (unparsed) |  |
| **parkinsonismo** ·síndrome | parkinsonism | síndrome rígido-acinético, bradicinesia, **EP** | `/motor/tone/upper_limb/R=rigid_cogwheel`<br>`/gait/pattern=parkinsonian` | 🟠 0/2: 🟠 «síndrome parkinsoniano derecho» (pregunta); ❌ «bradicinesia derecha» (unparsed) | 🆕 Bradicinesia (tapping) y temblor de reposo |

---

## 4. Comparación con MedGemma y con chatbots públicos

**Qué se intentó (05-12-2026, Europe/Madrid).** Tres preguntas que reproducen huecos de este lote, enviadas literalmente (`chatbots/prompts.json`):

- **P1** «Paciente diestro. Exploración: debilidad 4/5 en todos los grupos musculares del brazo y la pierna derechos; lado izquierdo 5/5. No se han explorado reflejos ni sensibilidad. ¿Dónde localizas la lesión? Responde en máximo 3 frases.»
- **P2** «Paciente con debilidad de la mitad inferior de la cara derecha; arruga la frente y cierra el ojo derecho con normalidad. Resto de la exploración normal. ¿Dónde localizas la lesión? Responde en máximo 3 frases.»
- **P3** «Paciente diestro con heminegligencia izquierda visual aislada, sin paresia y sin hemianopsia. ¿Dónde localizas la lesión? Responde en máximo 3 frases.»

### 4.1 MedGemma: no se obtuvo ninguna respuesta

| Intento | Hora | Resultado (error literal) |
|---|---|---|
| API de metadatos de Hugging Face (`/api/models/google/medgemma-4b-it`) | 16:46 | HTTP 429: «We had to rate limit your IP (…). To continue using our service, create a HF account or login to your existing account, and make sure you pass a HF_TOKEN if you're using the API.» |
| Inferencia HF sin token (`router.huggingface.co/hf-inference/models/google/medgemma-4b-it` y `/v1/chat/completions`) | 16:46 | Devuelve la página HTML de Hugging Face, sin respuesta del modelo |
| Space `warshanks/medgemma-27b-it`, `rishiraj/medgemma-27b-text-it` y `warshanks/medgemma-4b-it` vía API del Hub | 16:46 | `429 Too Many Requests: you have reached your 'api' rate limit… (0/500 requests remaining in current 300s window)` |
| Space `rishiraj/medgemma-27b-text-it` directo (`/predict`, P1–P3) | 16:48–16:49 | `AppError('You have exceeded your ZeroGPU runs limit. Authenticate with a Hugging Face token for more quota …')` |
| Space `warshanks/medgemma-27b-it` directo (`/chat`, P1–P3) | 16:49 | `AppError('You have exceeded your ZeroGPU quota (240s requested vs. -120s left). … Authenticate with a Hugging Face token for more quota …')` |

La IP de la caja es compartida y la cuota anónima de ZeroGPU ya estaba agotada. Para comparar con MedGemma hace falta un token de Hugging Face del usuario (no se usó ni se buscó ninguno) o ejecutar el modelo en local. Registro completo en `chatbots/probe.log`, `medgemma-api*.log` y `medgemma-answers.log`.

### 4.2 Chatbot público consultado: Pollinations (`text.pollinations.ai`, acceso anónimo)

Endpoint `POST https://text.pollinations.ai/openai`, `model: "openai"`, `seed: 1`. El servicio declaró el modelo `gpt-6-luna-classic` (lista de modelos anónimos: «openai-fast — GPT-6 Luna, no reasoning (Azure)»). ⚑ Es un agregador de terceros, no el producto oficial de ningún proveedor; la identidad del modelo es la que declara el servicio. Respuestas **literales** (`chatbots/pollinations.log`):

| Pregunta | Hora | Respuesta literal | Motor NeuroLoc (misma entrada) | Comparación |
|---|---|---|---|---|
| P1 | 16:46:32 | «Hemiparesia derecha: la lesión probablemente está en la vía corticoespinal izquierda, por encima de la decusación piramidal. Con estos datos no se puede precisar más; podría localizarse en corteza, cápsula interna o tronco encefálico izquierdo.» | `multifocal`: raíces C6 + C8 + L4 derechas, 0,21 (sección 1.2) | **El chatbot acierta y el motor no.** Confirma el hueco n.º 1 |
| P2 | 16:46:37 | «Lesión de la vía corticonuclear izquierda, por encima del núcleo del facial (neurona motora superior). La frente y el cierre ocular se conservan porque reciben inervación cortical bilateral.» | `undetermined` LOC-CN-009, corteza facial izq. / corona radiada–cápsula, 0,50, `HEIGHT_UNDETERMINED` | Coinciden en lado y nivel; el motor es más prudente con la altura |
| P3 | 16:46:42 | «En el hemisferio derecho, en la red atencional visuoespacial —típicamente el lóbulo parietal posterior (unión temporoparietal). La ausencia de hemianopsia y paresia favorece una lesión cortical asociativa, no de vías visuales primarias ni motoras.» | `undetermined` LOC-CRS-041, parietal derecho, 0,19 | Misma estructura; el chatbot afina más (unión temporoparietal) y el motor tiene poca confianza |

### 4.3 Chatbots públicos no consultados

ChatGPT, Gemini, Claude, Copilot y Perplexity piden inicio de sesión o navegador; la caja no tiene navegador y no se usó ninguna cuenta. **No hay respuestas suyas en este documento** y no se debe atribuirles ninguna. Para completarlo: abrir esas webs en un navegador con sesión y pegar P1–P3 literalmente.

**Conclusión ⚑ (n = 3, sin validez estadística).** En las preguntas de un solo síndrome, el chatbot general responde como un libro de texto, y en P1 mejor que el motor. La ventaja del motor (determinista, trazable, con reglas y avisos) no compensa una respuesta equivocada en un cuadro tan básico como la hemiparesia: es el arreglo más urgente del lote.
