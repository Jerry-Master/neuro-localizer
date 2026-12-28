# Evidencia clínica

Cada regla del motor (`evidence/rules/<ID>.json`), cada caso dorado (`evidence/cases/<id>.json`) y cada entrada del léxico
(`evidence/lexicon/<término>.json`) cita sus fuentes. Los signos que cambian con el tiempo (`algo/src/temporal.ts`, `algo/src/series.ts`) van en `evidence/temporal/<CÓDIGO>.json`. Índice navegable: [`docs/evidence/index.md`](../docs/evidence/index.md)
(no está en git: se genera con `cd algo && npm run docs` y CI lo adjunta como artefacto `generated-docs`).

## Formato (validado por `evidence/schema.json`)
```json
{
  "id": "LOC-BS-031",
  "claim": "Lo que afirma la regla, en una frase: hallazgos → estructura, lado, nivel.",
  "sources": [
    { "ref": "Blumenfeld, Neuroanatomy through Clinical Cases 3e (2021), Tabla 14.7", "type": "textbook", "page": "658-659",
      "quote": "cita literal corta que respalda la afirmación", "url": null }
  ],
  "verdict": "supported",
  "notes": "discrepancias, matices, qué se cambió"
}
```

- `type`: `textbook` | `review` (StatPearls/NCBI, revisión con revisores) | `guideline` (ASIA/ISNCSCI, MRC, consenso) | `case_report` | `atlas` (Radiopaedia).
- `verdict`:
  - `supported`: al menos una fuente de nivel 1 (`textbook`, `review` o `guideline`) con una cita que coincide en disparador, lado y nivel.
  - `corrected`: la fuente contradecía la regla y la regla se corrigió en el mismo PR (explicado en `notes`).
  - `partial`: la fuente respalda el núcleo, pero algún detalle de la regla (peso, tope, signo de apoyo) no tiene cita.
  - `needs-source`: aún sin fuente de nivel 1.
- Fuentes locales (PDF de Jose en `~/Desktop/Libros`, no se copian al repo): Blumenfeld 3e (2021) y ten Donkelaar, *Clinical Neuroanatomy* (2020). El campo `page` es siempre la página impresa, no la hoja del PDF. Para encontrarla:
  - Blumenfeld 3e: hoja del PDF = impresa + 24.
  - Waxman: hoja = impresa + 17 (el visor suele mostrar ya la impresa).
  - Haines: coinciden.
  - ten Donkelaar: la diferencia varía a lo largo del libro (11-15 hojas); el visor suele mostrar ya la impresa.
  - Brazis 8.ª y *Neuroscience* 7.ª: ediciones digitales repartidas en hojas propias, sin página impresa. Se cita capítulo y apartado o concepto, sin `page`; se busca por el título o por una palabra del texto.
- Las citas son cortas (≤ 2 frases).
