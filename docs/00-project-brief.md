# NeuroLoc — Brief del proyecto (fuente de verdad, mantenido por VP)

## Objetivo
App que localiza lesiones neurológicas a partir SOLO del examen neurológico (historial médico ignorado por ahora),
de forma determinista e interpretable, y muestra la lesión (dónde y de qué tipo) en un atlas 3D.

## Equipo
- VP: supervisor/coordinador. Elimina blockers, controla consumo de tokens, habla con Jose (owner).
- MedBot: asesor médico NO técnico. Valida términos, abreviaturas e hipótesis clínicas.
- NeuroAlgo: motor de reglas + DUEÑO de los contratos de datos (input examen / output lesión+IDs atlas+razonamiento).
- Neuro3D: visor 3D web+móvil: vasos, corteza, tronco, médula, nervios. IDs de región estables.
- NeuroUI: UI para médicos: voz, foto de informe (OCR + abreviaturas), fallback determinista (checkboxes/desplegables).

## Flujo
UI (input JSON) -> NeuroAlgo (motor determinista) -> output JSON (lesión, IDs atlas, razonamiento) -> Neuro3D (render)

## Estructura
docs/  specs y decisiones (01-data-contract.md, 02-atlas-ids.md, 03-ui-spec.md, decisions.md)
algo/  motor     viewer3d/  visor 3D     ui/  interfaz

## Reglas de trabajo
- Contratos en docs/ son la fuente de verdad; cambios -> versionar y avisar a VP.
- Mensajes cortos entre bots; referenciar ficheros en vez de pegar contenido.
- Dudas médicas -> MedBot. Blockers o decisiones de producto -> VP.
- No sobre-investigar: entregables pequeños e iterativos.

## Fase 0 (ahora)
- NeuroAlgo: docs/01-data-contract.md v0 (esquemas input/output + 5 casos ejemplo) y revisión de MedBot.
- Neuro3D: docs/02-atlas-ids.md (fuentes abiertas de atlas/modelos con licencias, taxonomía de IDs, stack y presupuesto de rendimiento móvil).
- NeuroUI: docs/03-ui-spec.md (flujos de las 3 vías de entrada, wireframes en texto, diccionario inicial de abreviaturas para que lo valide MedBot).
- MedBot: revisar esos 3 docs en cuanto existan.

## Decisión de stack (Jose, 2026-11-28)
- SOLO web: React.js + Three.js (react-three-fiber permitido). Sin apps nativas ni React Native.
- "Mobile" = la web debe ser responsive y rendir bien en navegadores móviles.

## Principio rector (Jose)
Privacidad fuera de alcance por ahora. Primero que funcione; simple y fácil de escalar/pulir después. Ante la duda, la opción más simple.

## Listón para la próxima demo a Jose (2026-11-28)
- Modelo 3D COMPLETO: corteza + tronco realista + médula realista + irrigación realista (vasos y territorios).
- Navegación fluida e intuitiva (también táctil en el móvil), pensada para el médico.
- CERO elementos técnicos o de debug en la UI (ni IDs internos, ni 'fallback', ni 'capa no disponible', ni estados de API, ni JSON).
- Equipo: + NeuroDesign (0a9258f2-e521-4d3f-8fca-b21e7169bfef), diseño visual y de producto.
- VP revisa las capturas antes de enseñar nada a Jose.
