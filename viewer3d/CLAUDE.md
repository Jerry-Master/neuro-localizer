# viewer3d/ — visor 3D y atlas

Mapa: `../ARCHITECTURE.md` (receta «Estructura del visor»). Reglas generales: `../CLAUDE.md`.

- `src/viewer/` es lo que usa la app (`ui/src/components/Viewer.tsx`): `Neuro3DViewer.tsx` (escena), `layers.ts` (capas y mallas), `registry.ts` (registro del atlas), `anatomy.ts` (grupos, vías y textos del inspector).
- `public/` guarda las mallas `.glb` y `registry.json` ya fabricadas; se generan con `pipeline/` (`pipeline/README.md`, Python + Node). No se editan a mano.
- Todo id de atlas que emita el motor tiene que existir aquí y en `../docs/atlas-registry-draft.json`; lo comprueba `algo/test/atlas-coverage.test.ts`.
- Rendimiento y carga: `../docs/viewer3d-perf.md`, `../docs/viewer3d-pipeline.md`.
