// Run from viewer3d. Centroids are vertex averages, not anatomical landmarks.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'atlas-'))
function scan(lod) {
  const file = join(dir, lod + '.json')
  const names = ['brainstem', 'spinal', 'deep', 'vessels'].map(n => n + '.' + lod)
  names.push(lod === 'high' ? 'cortex.41k' : 'cortex.10k', 'territories_deep', 'pns')
  execFileSync(process.execPath, ['pipeline/glb_centroids.mjs', file, ...names.map(n => 'public/assets/' + n + '.glb')])
  return JSON.parse(readFileSync(file, 'utf8'))
}
try {
  const high = scan('high'), low = scan('low')
  const missing = Object.keys(high).filter(id => !low[id])
  const errors = []
  const distances = Object.keys(high).filter(id => low[id]).map(id => ({
    id, mm: +Math.hypot(...high[id].c.map((x, i) => x - low[id].c[i])).toFixed(2)
  })).sort((a,b) => b.mm - a.mm)
  const levels = [...new Set(Object.keys(high).filter(id => id.endsWith('.hemicord')).map(id => id.split('.')[1]))]
    .sort((a,b) => 'ctls'.indexOf(a[0]) - 'ctls'.indexOf(b[0]) || +a.slice(1) - +b.slice(1))
  if (levels.length !== 30) errors.push({expectedLevels:30, actual:levels.length})
  const joins = []
  for (const [lod, data] of Object.entries({high, low})) {
    for (const side of ['l','r']) {
      let prev
      for (const level of levels) {
        const id = ['sc', level, side, 'hemicord'].join('.'), area = data[id]
        if (!area || area.max[1] - area.min[1] > 40 || (prev && prev.c[1] <= area.c[1])) errors.push({lod,id})
        if (prev && area) joins.push({lod,id, gapY: +(prev.min[1] - area.max[1]).toFixed(2)})
        prev = area
      }
    }
  }
  console.log(JSON.stringify({high:Object.keys(high).length,low:Object.keys(low).length,missing,
    largestShifts:distances.slice(0,10), largestGaps:joins.sort((a,b)=>b.gapY-a.gapY).slice(0,4),
    largestOverlaps:joins.slice(-4),errors},null,2))
  if (errors.length || missing.length || Object.keys(low).some(id => !high[id])) process.exitCode = 1
} finally {
  rmSync(dir, {recursive:true})
}
