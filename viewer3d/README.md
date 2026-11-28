# NeuroLoc · viewer3d (prototipo, no apto para uso clínico)
Vite + React + TS + @react-three/fiber + drei. Componente `<Neuro3DViewer>` en `src/viewer/`.

```
npm install && npm run dev            # http://127.0.0.1:5173
npm run build && npm run preview      # http://127.0.0.1:4173  (?case=demo/ids-no-disponibles.json, ?lod=low)
```
API: prop `payload` (contrato `neuroloc.highlight/0.1`) o `ref` → `highlight(ids, lesionType, role?)`, `setPayload(p)`, `clear()`, `getResolution()`.
Eventos: `onResolved(entries)` (ok | fallback | layer_unavailable | unknown_id), `onRegionSelected(id, label)`, `onReady`.
Pipeline de assets: `../docs/viewer3d-pipeline.md`. Créditos: `public/CREDITS.md`.
