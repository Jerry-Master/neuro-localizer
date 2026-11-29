// Open-world calibration constants (0.4.0). Fitted by `node test/calibrate.ts` on the synthetic bench (perturbed golden
// cases with known answer + exams where the right answer is «no lo sé»). Synthetic ≠ clinical: prospective validation
// on adjudicated cases is still pending. Re-run the fit after changing rules, weights or priors.
// Choice (bench 0.4.0: 710 positives, 111 negatives): T 0.75 / null 2 is within 0.003 Brier of the grid optimum (T 0.4) but
// less extreme (robust to over-fitting a bench built from the same rules) and abstains more on degraded exams:
// Brier 0.078, ECE 0.056, answers 72 % of positives with 87 % accuracy, abstains on 100 % of negatives and 0 % of complete goldens.
export const CALIBRATION = { temperature: 0.75, nullKey: 2, abstainBelow: 0.4 };
