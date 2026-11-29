# neurospot

Prototipo que localiza lesiones neurológicas a partir del examen neurológico (sin historial médico), de forma determinista e interpretable, y las muestra en un atlas 3D.

**PROTOTIPO — NO APTO PARA USO CLÍNICO.**

© 2026 José Pérez Cano. Licencia [PolyForm Strict 1.0.0](LICENSE.md): solo uso no comercial, sin redistribución ni modificaciones. Cualquier uso comercial requiere una licencia de pago. Ver [`NOTICE.md`](NOTICE.md).

Demo: https://neurospot.es/ (también https://jerry-master.github.io/neuro-localizer/ mientras se propaga el DNS)

## v3 (rama `v3-production`): qué hay de nuevo

Plan y medidas: `docs/05-production-plan.md`.

- **Atlas completo**: núcleos profundos, cápsula interna (brazos y rodilla), cerebelo, vía óptica (nervio, quiasma, cintillas, radiación) y un esquema de raíces, cola de caballo, plexos y nervios periféricos. Todo ID que emite el motor tiene geometría (test `algo/test/atlas-coverage.test.ts`).
- **Visor**: separar estructuras (vista explosionada), corte sagital/coronal/axial, 6 vistas + «Todo», buscador de estructuras, ficha clínica al tocar (papel en el resultado, hallazgos que explica, qué produce una lesión ahí, «vía completa»).
- **Motor 0.3.0**: varias lesiones (búsqueda multifocal con parsimonia), escalera de certeza («qué es seguro y qué no»), siguiente exploración más útil (simulación de hallazgos no explorados), traza de reglas («¿por qué no…?»).
- **Validación clínica**: «Cómo se ha llegado» (grafo hallazgos → signos → localizaciones → resultado) y la página `revision.html` con el árbol de decisión de cada regla, prueba con casos y veredicto exportable (JSON/CSV).

## Estructura

- `docs/` — especificaciones, contratos de datos, registro de atlas y decisiones
- `algo/` — motor de reglas (TypeScript, determinista)
- `viewer3d/` — visor 3D (React + TypeScript + Three.js / react-three-fiber)
- `ui/` — interfaz de entrada del examen (en diseño)

## Cómo ejecutarlo en local

Visor 3D:

```bash
cd viewer3d
npm ci
npm run dev          # http://127.0.0.1:5173
```

Parámetros opcionales: `?lod=low` (mallas más ligeras) y `?case=demo/ids-no-disponibles.json`.

Motor de localización:

```bash
cd algo
npm ci
npm test
```

## Datos crudos del atlas

Los atlas originales (FreeSurfer/TemplateFlow, Allen, PAM50, BodyParts3D, NIfTI, etc.) **no** se incluyen en este repositorio: pesan más de 1 GB. Lo que sí va al repo son los GLB y JSON ya procesados en `viewer3d/public/`, que es lo que usa la app en tiempo de ejecución.

Para regenerar esos assets desde las fuentes:

```bash
cd viewer3d
bash pipeline/fetch_raw.sh                 # corteza fsaverage + territorios Liu
bash pipeline/build_brainstem.fetch.sh     # tronco, médula, tractos, PAM50
npm run assets                             # conversión + meshopt (corteza y territorios)
# además: pipeline/build_brainstem.py, build_spinal.py, build_vessels.py, build_registry.py
```

Detalles en `docs/viewer3d-pipeline.md`. Fuentes y licencias en `docs/asset-sources.md`.

## Publicación

El repositorio es https://github.com/Jerry-Master/neuro-localizer (rama `main`). Un push a `main` lanza GitHub Actions, construye el visor y lo publica en GitHub Pages con el dominio propio https://neurospot.es/ (CNAME en el artefacto; el dominio se configura en Settings → Pages)

## Licencia

neurospot **no es software libre**. © 2026 José Pérez Cano, bajo la [PolyForm Strict License 1.0.0](LICENSE.md) (detalles en [`NOTICE.md`](NOTICE.md)).

- Permitido sin pagar: uso no comercial (estudio personal, investigación, y uso no comercial por universidades, centros públicos de investigación, organizaciones sanitarias públicas y administraciones).
- No permitido sin licencia escrita: cualquier uso comercial, redistribuir el software, modificarlo o crear obras derivadas. La licencia comercial puede incluir pago de licencia o royalties. Contacto: https://github.com/Jerry-Master
- Los activos 3D y demás materiales de terceros (ver `viewer3d/public/CREDITS.md` y `docs/asset-sources.md`) mantienen sus propias licencias.
