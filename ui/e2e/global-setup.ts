import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Remove failure screenshots of the previous run so docs/screenshots-qa/ only holds the current failures.
export default async function globalSetup() {
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../docs/screenshots-qa')
  fs.mkdirSync(dir, { recursive: true })
  for (const f of fs.readdirSync(dir)) if (f.startsWith('FAIL__')) fs.rmSync(path.join(dir, f))
}
