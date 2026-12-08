# Backlog

Única fuente de trabajo pendiente del proyecto. No hay `HANDOFF.md` ni secciones «pendiente» sueltas en otros documentos.

## Zonas

La app tiene tres partes que se trabajan por separado. Cada una tiene su archivo:

| Archivo | Zona | Código |
|---|---|---|
| [`algo.md`](algo.md) | Motor de localización, reglas, léxico clínico, evidencia | `algo/`, `evidence/` |
| [`ui.md`](ui.md) | Formulario, dictado, resultados, e2e | `ui/` (salvo el visor) |
| [`3d.md`](3d.md) | Visor 3D, atlas, mallas | `viewer3d/`, `ui/src/components/Viewer.tsx` |

Lo que no es de ninguna zona va al final de este README («Transversal»).

## Formato

Cada archivo tiene las secciones **Bug**, **Feature** y **Refactor**. Si hace falta, añade una cuarta: **Bloqueado: validación clínica**, con lo que espera la respuesta de un neurólogo.

Una entrada por línea:

```
- [ ] ALG-B-03 · Título corto — contexto mínimo para empezar (fuente: doc/commit/archivo:línea)
```

- ID: `ALG` / `UI` / `3D` / `X` (transversal), luego `B` / `F` / `R` / `C` (clínico) y un número. Los números no se reutilizan.
- Contexto: lo necesario para empezar sin leer conversaciones antiguas.

## Cómo se usa (agentes y personas)

1. **Al empezar una sesión:** lee el archivo de la zona en la que vas a trabajar y elige entradas de ahí. Una sesión, una zona.
2. **Antes de añadir una entrada:** comprueba con `git grep` en `main` que no esté ya hecha ni apuntada.
3. **Si encuentras algo fuera del alcance de tu tarea:** apúntalo aquí, en su zona y sección, y sigue con tu tarea. No lo arregles de paso.
4. **Al terminar una entrada:** bórrala en el mismo PR y cita su ID en el commit o la descripción del PR. El historial queda en git, en `docs/CHANGELOG-ruleset.md` y en `docs/medical-review.md`.
5. **Las capturas que hagas para comprobar algo son temporales.** Van al scratchpad o a `ui/e2e/build/`, nunca al repo.

## Decisiones (no son tareas)

- **Sensibilidad termoalgésica:** `pain_temp` sigue siendo una sola modalidad. Dolor y temperatura van por la misma vía y en la clínica se exploran juntos. Si algún día se separan, deben quedar uno al lado del otro en la UI.

## Transversal

### Feature
- [ ] X-F-01 · Validación clínica y evaluación con casos reales — las reglas, los priors y la calibración son sintéticos y están «PENDIENTE de validación» (`docs/medical-review.md`, `docs/05-production-plan.md` §4).
- [ ] X-F-02 · Trabajo regulatorio antes de cualquier uso clínico (`docs/05-production-plan.md` §4).
- [ ] X-F-03 · Posible backend de voz (AWS Transcribe + Nova Micro, o Whisper en navegador/Lambda). Ramas borradas en la limpieza de 2026-12; solo locales y nunca subidas: se recuperan en el Mac de José con `git branch voz-aws 7441a02` mientras el reflog las conserve (~90 días). Contienen `5d1e434` (AWS) y `7441a02` (Whisper). Sin valor ahora; solo si se decide montar un backend.
- [ ] X-F-04 · Signos que cambian con el tiempo, sin campo de tiempo ni varias exploraciones (propuesta, pendiente del OK de José) — tipos: (1) primera motoneurona que tarda en aparecer: shock medular y shock de un ictus agudo (flácido y arrefléxico → espástico en días o semanas); (2) segunda motoneurona tardía: atrofia, fasciculaciones, palidez papilar a las 4-6 semanas, arreflexia del Guillain-Barré, que tarda en instaurarse; (3) signos que se compensan: nistagmo vestibular, desviación de la mirada, heminegligencia, afasia global; (4) regeneración aberrante, que aparece tarde: sincinesias del VII y regeneración aberrante del III; (5) progresión: cambia la extensión, no el tipo. Solo (1) y (2) dan la vuelta a la lectura de un hallazgo, así que la localización no necesita el tiempo si el motor lee esos hallazgos sin presuponerlo (ALG-F-09) y la UI pide una exploración combinada (UI-F-15). Fuentes: Blumenfeld 3e pp. 63, 239, 286, 326, 520, 908.
