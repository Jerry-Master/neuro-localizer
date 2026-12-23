# Backlog · ui (formulario, dictado, resultados, e2e)

Ver [README](README.md) para el formato y el flujo. El visor 3D va en [3d.md](3d.md).

## Bug

## Feature
- [ ] UI-F-23 · Recuento distinto del mismo caso — el formulario dice «22 hallazgos alterados» (cuenta campos) y Evolución «11 alterados» (agrupa los músculos y reflejos de un miembro). Usar una sola cuenta, la de signos agrupados (`ui/src/App.tsx`, `evolutionRows`). Visto en UI-F-10.
- [ ] UI-F-24 · Fuerza y reflejos por formulario, demasiado largos en móvil — la sección de fuerza mide 2500 px y cada músculo muestra un solo lado: marcar 3/5 en tibial anterior izquierdo cuesta 5 toques (con el buscador, 4 para todo el pie). Probar una rejilla D / I por músculo. Visto en UI-F-10.
- [ ] UI-F-13 · «¿Por qué no otra localización?» con razones clínicas — hoy lista reglas casi disparadas por número de condiciones que fallan: mesencéfalo (falta III), bulbo medial (falta XII), cerebelo (falta ataxia), sin relación con el caso. Mostrar por nivel lo que lo descarta (ALG-F-11), p. ej. «Corteza: no, la termoalgésica está alterada con la mecanosensibilidad normal y hay nivel sensitivo». Depende de ALG-F-11 (ALG-F-10 hecha en el ruleset 0.14.0: LOC-CTX-012).
- [ ] UI-F-18 · Zonas corporales en Sensibilidad — chips o silueta (cara, brazo, mano, tronco, pierna, pie) sin abrir «Más»; se une con UI-F-09. El dictado debe pasar «hipoestesia en cara y brazo derechos» a zonas: hoy exige un dermatomo o manda al formulario (`ui/src/parse/parser.ts`, sensibilidad por dermatomas). Depende de ALG-F-14.

## Refactor

## Bloqueado: validación clínica
- [ ] UI-C-01 · Preajuste VII «Periférica» frente a «Completa»: ¿«Periférica» debe marcar el cierre ocular débil? Hoy no lo toca (`ui/src/catalog/catalog.ts`, preajustes VII).
