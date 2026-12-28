// Text helpers: stored params hold codes and numbers only; these render them into localized words (01 §3) and build the
// atlas / label parameters of a hypothesis.
import { opp, type Side } from "../normalize.ts";
import type { Params } from "../predicates.ts";
import { segToken } from "../segments.ts";
import { APHASIA_NAME, NERVE_NAME, SIDE_F, SIDE_LADO, SIDE_WORD, TOWARD, type Locale } from "../i18n.ts";
import type { Hyp, SideCode } from "./score.ts";

/** Neuro3D highlight payload keeps the registry convention: L→l, R→r, bilateral/midline→m. */
export const toAtlasLat = (x: SideCode): "l" | "r" | "m" => (x === "L" ? "l" : x === "R" ? "r" : "m");

export const textFor = (locale: Locale) => {
  const sw = SIDE_WORD[locale];
  /** Stored params hold codes/numbers only; rendering maps codes to localized words (01 §3). */
  const renderParams = (p: Params): Params => {
    const out: Params = { ...p };
    const sides: [string, string][] = [["side", "S"], ["opposite_side", "O"], ["lesion_side", "s"]];
    for (const [k, ph] of sides) if (typeof p[k] === "string") {
      const v = p[k] as string;
      out[ph] = sw[v]; out[`${ph}_f`] = SIDE_F[locale][v]; out[`${ph}_lado`] = SIDE_LADO[locale][v];
    }
    if (typeof p.toward === "string") out.toward = TOWARD[locale][p.toward];
    if (typeof p.face === "boolean") out.face = p.face ? (locale === "es" ? "sí" : "yes") : "no";
    if (typeof p.type === "string" && APHASIA_NAME[locale][p.type]) out.type = APHASIA_NAME[locale][p.type];
    if (typeof p.nerves === "string") out.nerves = p.nerves.split(",").map((n) => NERVE_NAME[locale][n] ?? n).join(", ");
    if (typeof p.roots === "string") out.roots = p.roots.replaceAll(",", ", ");
    return out;
  };
  const sideParams = (S?: Side): Params => (S ? { side: S, opposite_side: opp(S) } : {});
  const tplParams = (h: Hyp): { atlas: Params; label: Params } => {
    const sp: Params = h.span ? { from: segToken(h.span.from), to: segToken(h.span.to) } : {};
    const lat = toAtlasLat(h.lesion);
    const label: Params = { s: sw[h.lesion], s_f: SIDE_F[locale][h.lesion], s_lado: SIDE_LADO[locale][h.lesion], ...(h.root ? { root: h.root } : {}), ...(h.span ? { range: h.span.from === h.span.to ? h.span.from : `${h.span.from}–${h.span.to}`, sens: h.span.sens ?? h.span.to, from_seg: h.span.from } : {}),
      ...(h.S ? { S: sw[h.S], S_f: SIDE_F[locale][h.S], S_lado: SIDE_LADO[locale][h.S], O: sw[opp(h.S)], O_f: SIDE_F[locale][opp(h.S)] } : {}) };
    return { atlas: { s: lat, o: lat === "l" ? "r" : lat === "r" ? "l" : "m", ...sp, ...(h.root ? { root: h.root.toLowerCase() } : {}) }, label };
  };
  // Weights stay in params.discriminators / hypotheses[].discriminators (technical); the sentence only says for/against.
  const discText = (h: Hyp) => {
    const pro = h.discs.filter((d) => d.weight > 0).map((d) => d.label), con = h.discs.filter((d) => d.weight < 0).map((d) => d.label);
    const es = locale === "es";
    return (pro.length ? ` ${es ? "A favor" : "For"}: ${pro.join("; ")}.` : "") + (con.length ? ` ${es ? "En contra" : "Against"}: ${con.join("; ")}.` : "");
  };
  return { sw, renderParams, sideParams, tplParams, discText };
};
export type TextFns = ReturnType<typeof textFor>;
