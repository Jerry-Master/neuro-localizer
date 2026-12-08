> **Superado por el ruleset 0.6.0.** Q1 (priors) y Q2 (dividir CRS-024) están respondidas en código (−0,4 / −0,4; CRS-024 → 037/038/039). Lo pendiente está en [`docs/backlog/`](backlog/README.md).

# Lote MedBot 02 — red de seguridad (reglas gruesas `LOC-CRS-*`, 0.2.2, todas `pending`)
Solo se usan si no se dispara ninguna regla específica (estas siempre van por delante). Confianza ≤0,5; texto «hallazgo poco específico → nivel X». Prior = desempate (log-odds). Sin discriminadores.

| id | Condición (hallazgo alterado) | Conclusión (nivel · lado) | prior |
|---|---|---|---|
| CRS-001 | Debilidad o signos piramidales en un lado (plantar extensor, clonus, Hoffmann/variantes, espasticidad, Ashworth, claudicación en mantenimiento, ROT ≥3+, abdominales/cremastérico ↓) | Vía piramidal hacia ese hemicuerpo: hemisferio/tronco contralateral o médula ipsilateral | −0,5 |
| CRS-002 | Debilidad, ROT 0/1+, atrofia, fasciculaciones, hipotonía, escápula alada, talones/puntillas | Nervio, plexo o raíz ipsilateral (o asta anterior) | −0,3 |
| CRS-003 | Debilidad en ambos lados | Bilateral: médula, nervios, unión neuromuscular o músculo | −0,6 |
| CRS-010 | Sensibilidad alterada en región/dermatoma/territorio de un lado | Nervio o raíz ipsilateral (o vía central) | −0,3 |
| CRS-011 | Sensibilidad cortical, extinción o patrón hemicorporal de un lado | Hemisferio contralateral (parietal o tálamo) | 0 |
| CRS-012 | Sensibilidad o esfínteres sin lado (incl. anal/bulbocavernoso) | Médula, cola de caballo o nervios (nivel no determinable) | −1 |
| CRS-020/025/026/029/031–035 | I, IV, VI, V, VII (frente/cierre/gusto/hiperacusia), VIII, IX–X, XI, XII de un lado | Ese nervio ipsilateral o su núcleo | −0,3 |
| CRS-021 | Agudeza, fondo, DPAR o defecto monocular de un ojo | Ojo o nervio óptico ipsilateral | −0,3 |
| CRS-022 | Defecto homónimo de un hemicampo | Vía visual retroquiasmática contralateral | 0 |
| CRS-023 | Hemianopsia bitemporal | Quiasma | 0 |
| CRS-024 | Pupila, ptosis o III par de un lado | III par ipsilateral, vía simpática o mesencéfalo | −0,3 |
| CRS-027 | INO, parálisis de la mirada horizontal hacia un lado, lateropulsión | Tronco del encéfalo ipsilateral | 0 |
| CRS-028 | Oculomotricidad, Weber, IX–X, XII, mandibular, habla sin lado | Tronco del encéfalo o pares craneales (lado no determinable) | −0,8 |
| CRS-030 | Debilidad facial inferior o disociación automático-voluntaria | Vía corticobulbar contralateral | 0 |
| CRS-040 | Lenguaje, apraxia del habla, apraxia, Gerstmann | Hemisferio dominante | 0 |
| CRS-041 | Negligencia de un lado | Corteza parietal contralateral | 0 |
| CRS-042 | Estado mental, liberación frontal, meníngeos | Afectación difusa/bihemisférica (no focal) | −0,8 |
| CRS-050 | Coordinación alterada en un lado | Hemisferio cerebeloso ipsilateral (ataxia sensitiva no excluida) | 0 |
| CRS-051 | Marcha, tándem, Romberg, ataxia de tronco, fatigabilidad | Línea media (vermis, propiocepción, unión neuromuscular u otra) | −0,8 |
| CRS-099 | Cualquier otro hallazgo | Sistema nervioso, nivel no determinable | −3 |

Preguntas: ¿priors central (−0,5) vs periférico (−0,3) ante debilidad aislada sin reflejos? ¿CRS-024 debería separar miosis (simpática) de midriasis (III)?
