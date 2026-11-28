// Node-only CLI: node src/cli.ts localize <exam.json> [--registry <atlas-registry.json>]
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { localize } from "./engine.ts";

const [cmd, file, ...rest] = process.argv.slice(2);
if (cmd !== "localize" || !file) { console.error("usage: node src/cli.ts localize <exam.json> [--registry <file>]"); process.exit(2); }
const i = rest.indexOf("--registry");
const def = fileURLToPath(new URL("../../docs/atlas-registry-draft.json", import.meta.url));
const regPath = i >= 0 ? rest[i + 1] : existsSync(def) ? def : undefined;
const registry = regPath ? JSON.parse(readFileSync(regPath, "utf8")) : undefined;
console.log(JSON.stringify(localize(JSON.parse(readFileSync(file, "utf8")), { registry }), null, 2));
