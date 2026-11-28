import { localize } from "../src/index.ts";
import { REGISTRY } from "../test/helpers.ts";
import { oneSigns, twoSigns, exam } from "../test/battery.ts";
const ONE = oneSigns(), TWO = twoSigns(ONE);
const c: Record<string, number> = {}; let n = 0, mf = 0, conf = 0, lowconf = 0, lowWithLevel = 0;
for (const [i, s] of [...ONE.map((x) => [x]), ...TWO].entries()) {
  const o: any = localize(exam(`x${i}`, s), { registry: REGISTRY }); n++;
  if (o.status === "multifocal") mf++;
  const sc = o.summary?.confident?.scope ?? "none"; c[sc] = (c[sc] ?? 0) + 1;
  if (["level", "side", "region", "structure"].includes(sc)) conf++;
  if (o.status === "low_confidence") { lowconf++; if (["system_side", "level", "side", "region", "structure"].includes(sc)) lowWithLevel++; }
}
console.log({ n, multifocal: mf, confidentScope: c, atLevelOrFiner: conf, lowconf, lowconfWithSideOrFiner: lowWithLevel });
