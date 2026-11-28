// Example cases (algo/fixtures), named in clinical language. Loaded into the form as confirmed findings.
const files = import.meta.glob('../../../algo/fixtures/*.input.json', { import: 'default' })
const NAMES: Record<string, { es: string; en: string }> = {
  left_mca: { es: 'Afasia y hemiparesia derecha', en: 'Aphasia and right hemiparesis' },
  wallenberg_right: { es: 'Síndrome cruzado con Horner derecho', en: 'Crossed syndrome with right Horner' },
  brown_sequard_right_t8: { es: 'Hemisección medular con nivel torácico', en: 'Hemicord syndrome with thoracic level' },
  common_peroneal_left: { es: 'Pie caído izquierdo', en: 'Left foot drop' },
  l5_radiculopathy_left: { es: 'Debilidad L5 izquierda', en: 'Left L5 weakness' },
  cauda_equina: { es: 'Debilidad de piernas con silla de montar', en: 'Leg weakness with saddle anaesthesia' },
  conus_medullaris: { es: 'Silla de montar y esfínteres', en: 'Saddle and sphincters' },
  median_cts_right: { es: 'Parestesias de la mano derecha (mediano)', en: 'Right hand paraesthesia (median)' },
  radial_spiral_groove_right: { es: 'Caída de la muñeca derecha', en: 'Right wrist drop' },
  ulnar_elbow_left: { es: 'Debilidad de la mano izquierda (cubital)', en: 'Left hand weakness (ulnar)' },
}
export const EXAMPLES = Object.keys(files).map((path) => {
  const id = path.split('/').pop()!.replace('.input.json', '')
  return { id, name: NAMES[id] ?? null, load: files[path] as () => Promise<unknown> }
}).filter((x) => x.name)
