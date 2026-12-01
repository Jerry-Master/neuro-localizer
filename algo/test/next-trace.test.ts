// 0.3.0: next best exam + rule trace («why not X?»).
import { test } from "node:test";
import assert from "node:assert/strict";
import { localize, nextExams, traceRules } from "../src/index.ts";
import { LEAVES } from "../src/data/leaves.ts";
import { CASES, REGISTRY, load, get } from "./helpers.ts";
import { exam } from "./battery.ts";

const weakDorsiflexionL = () => exam("dfl", [{ ptr: "/motor/groups/ankle_dorsiflexion/L", value: "3", family: "motor" }]);

test("nextExams: an isolated weak left dorsiflexion gets complementary, unexamined, left-sided suggestions", () => {
  const e = weakDorsiflexionL();
  const xs = nextExams(e, { registry: REGISTRY });
  assert.ok(xs.length >= 2 && xs.length <= 3, JSON.stringify(xs.map((x) => x.pointer)));
  for (const x of xs) {
    assert.equal(get(e, x.pointer), undefined, `${x.pointer} was already examined`);
    assert.ok(/\/L$/.test(x.pointer), `${x.pointer}: the healthy side does not help`);
    assert.ok(x.outcomes.some((o) => !o.abnormal) && x.outcomes.some((o) => o.abnormal));
    assert.ok(x.gain >= 0.15);
    assert.ok(LEAVES.some((l) => l.p === x.pointer));
  }
  // 0.4.0: with the open-world term a single weak muscle is «no lo sé»; the best next findings are those that turn it into a
  // specific peripheral pattern (peroneal vs L5: eversion, hallux, inversion, L5 dermatome, hip abduction).
  assert.ok(xs.some((x) => /ankle_eversion|hallux_extension|ankle_inversion|hip_abduction|\/L5\//.test(x.pointer)), "peroneal vs L5 discriminating finding");
  assert.deepEqual(nextExams(e, { registry: REGISTRY }), xs, "deterministic");
});
test("nextExams: nothing to suggest when the structure is already certain", () => {
  assert.deepEqual(nextExams(load("fixtures/median_cts_right.input.json"), { registry: REGISTRY }), []);
});
test("nextExams: zero abnormal findings → [] (the zero-findings screen handles it)", () => {
  assert.deepEqual(nextExams(exam("z", []), { registry: REGISTRY }), []);
});

test("traceRules: fired traces are exactly the rules behind the hypotheses; every non-fired rule says what failed", () => {
  for (const n of CASES) {
    const e = load(`fixtures/${n}.input.json`);
    const tr = traceRules(e);
    const fired = new Set(tr.filter((t) => t.fired).map((t) => t.rule_id));
    const o: any = localize(e, { registry: REGISTRY });
    for (const h of o.hypotheses) assert.ok(fired.has(h.rule_ids[0]), `${n}: ${h.rule_ids[0]} not fired in trace`);
    for (const t of tr) if (!t.fired) assert.ok(t.failed.length > 0, `${n}: ${t.rule_id} has no failing leaf`);
    for (const t of tr) if (t.fired) assert.equal(t.failed.length, 0);
  }
});

// MedBot 2026-12-01: isolated central facial palsy (lower face weak, forehead and eye closure confirmed normal).
const facialR = (prov = "form") => {
  const e = exam("facial", [{ ptr: "/cranial_nerves/VII/lower_face/R", value: "weak", family: "cranial" }, { ptr: "/cranial_nerves/VII/forehead/R", value: "normal", family: "cranial" },
    { ptr: "/cranial_nerves/VII/eye_closure/R", value: "normal", family: "cranial" }]);
  if (prov !== "form") e.meta.provenance = { ...(e.meta.provenance ?? {}), "/cranial_nerves/VII/forehead/R": prov, "/cranial_nerves/VII/eye_closure/R": prov };
  return e;
};
test("facial: right lower face weak + forehead/eye closure confirmed normal → left central (cortex/capsule), peripheral VII ruled out", () => {
  const o: any = localize(facialR(), { registry: REGISTRY });
  const top = o.hypotheses[0];
  assert.equal(top.rule_ids[0], "LOC-CN-009");
  assert.equal(top.side, "L");
  assert.ok(!o.hypotheses.some((h: any) => ["LOC-CN-007", "LOC-CRS-031", "LOC-CRS-036"].includes(h.rule_ids[0]) && h.compatibility === "most"));
});
test("facial: lower face alone (forehead not examined) → central first, peripheral VII only a low alternative", () => {
  const o: any = localize(exam("facial2", [{ ptr: "/cranial_nerves/VII/lower_face/R", value: "weak", family: "cranial" }]), { registry: REGISTRY });
  const ids = o.hypotheses.map((h: any) => h.rule_ids[0]);
  assert.equal(ids[0], "LOC-CRS-030");
  assert.ok(!ids.includes("LOC-CRS-031"), "CRS-031 no longer fires on lower face alone");
});
test("facial: weak forehead → peripheral VII, never the central fallback", () => {
  const e = exam("facial3", [{ ptr: "/cranial_nerves/VII/lower_face/R", value: "weak", family: "cranial" }, { ptr: "/cranial_nerves/VII/forehead/R", value: "weak", family: "cranial" }]);
  const ids = (localize(e, { registry: REGISTRY }) as any).hypotheses.map((h: any) => h.rule_ids[0]);
  assert.equal(ids[0], "LOC-CN-007");
  assert.ok(!ids.includes("LOC-CRS-030"));
});
test("nextExams (facial central): no unrelated sensory-nerve suggestion", () => {
  const xs = nextExams(facialR(), { registry: REGISTRY });
  assert.ok(!xs.some((x) => x.pointer.startsWith("/sensory/")), JSON.stringify(xs.map((x) => x.pointer)));
});

test("0.6.0: central facial palsy = side and system clear, only the height open", () => {
  const e = exam("fh", [{ ptr: "/cranial_nerves/VII/lower_face/R", value: "weak", family: "cranial" }, { ptr: "/cranial_nerves/VII/forehead/R", value: "normal", family: "cranial" }, { ptr: "/cranial_nerves/VII/eye_closure/R", value: "normal", family: "cranial" }]);
  const out: any = localize(e, { registry: REGISTRY });
  assert.equal(out.status, "undetermined");
  assert.equal(out.summary.indeterminate, "height");
  assert.equal(out.summary.frame.code, "cns.L");
  assert.ok(out.summary.frame.probability >= 0.7 && out.summary.frame.probability <= 0.95);
  assert.ok(out.warnings.some((w: any) => w.code === "HEIGHT_UNDETERMINED"));
});
test("0.6.0: lower face alone (forehead unexamined) = side/system undetermined, no frame", () => {
  const out: any = localize(exam("fs", [{ ptr: "/cranial_nerves/VII/lower_face/R", value: "weak", family: "cranial" }]), { registry: REGISTRY });
  assert.equal(out.summary?.indeterminate, "side_system");
  assert.equal(out.summary?.frame, undefined);
});
