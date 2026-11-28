// Writes pipeline/renderable-ids.json: every region id that has geometry in public/assets/*.glb (all LODs).
// The engine's atlas-coverage test reads it. Run after any asset build:  node pipeline/renderable_ids.mjs
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const glbs = fs.readdirSync('public/assets').filter((f) => f.endsWith('.glb')).map((f) => `public/assets/${f}`)
const tmp = 'pipeline/out/_c.json'; fs.mkdirSync('pipeline/out', { recursive: true })
execFileSync('node', ['pipeline/glb_centroids.mjs', tmp, ...glbs])
const ids = Object.keys(JSON.parse(fs.readFileSync(tmp, 'utf8'))).sort()
fs.writeFileSync('pipeline/renderable-ids.json', JSON.stringify({ generated_from: glbs.map((g) => g.split('/').pop()), ids }, null, 0) + '\n')
console.log('renderable ids:', ids.length)
