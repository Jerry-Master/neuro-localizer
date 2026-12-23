# Backlog · ui (formulario, dictado, resultados, e2e)

Ver [README](README.md) para el formato y el flujo. El visor 3D va en [3d.md](3d.md).

## Bug

## Feature
- [ ] UI-F-12 · Revisar la página de revisión en móvil contra el diseño original (una tarea por pantalla: mapa compacto + lista, detalle con veredicto fijo abajo, familias). Diseño: canvas «★ Revisión final» https://claude.ai/artifact/1mNG5bsa39LiBezW768r4y (la carpeta `design-exploration/` con las capturas se borró en 2026-12; están en el historial de git).
- [ ] UI-F-10 · Revisión de la navegación desde el punto de vista del usuario: recorrer la app con 6 tareas clínicas, en escritorio y móvil, contando clics (antiguo «PR G»).
- [ ] UI-F-13 · «¿Por qué no otra localización?» con razones clínicas — hoy lista reglas casi disparadas por número de condiciones que fallan: mesencéfalo (falta III), bulbo medial (falta XII), cerebelo (falta ataxia), sin relación con el caso. Mostrar por nivel lo que lo descarta (ALG-F-11), p. ej. «Corteza: no, la termoalgésica está alterada con la mecanosensibilidad normal y hay nivel sensitivo». Depende de ALG-F-11 (ALG-F-10 hecha en el ruleset 0.14.0: LOC-CTX-012).
- [ ] UI-F-18 · Zonas corporales en Sensibilidad — chips o silueta (cara, brazo, mano, tronco, pierna, pie) sin abrir «Más»; se une con UI-F-09. El dictado debe pasar «hipoestesia en cara y brazo derechos» a zonas: hoy exige un dermatomo o manda al formulario (`ui/src/parse/parser.ts`, sensibilidad por dermatomas). Depende de ALG-F-14.
- [ ] UI-F-21 · Guardar la evolución — las fechas viven en memoria: al recargar la página se pierden, igual que la exploración única. Con varias exploraciones se pierde más trabajo. Decidir si se exporta a un archivo o se guarda en el navegador (son datos de paciente).

## Refactor

## Bloqueado: validación clínica
- [ ] UI-C-01 · Preajuste VII «Periférica» frente a «Completa»: ¿«Periférica» debe marcar el cierre ocular débil? Hoy no lo toca (`ui/src/catalog/catalog.ts`, preajustes VII).
