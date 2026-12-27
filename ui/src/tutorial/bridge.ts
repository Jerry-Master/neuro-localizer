// What the tutorial may ask of the 3D viewer while it is on screen. The viewer fills it in; nothing else uses it.
export const viewerBridge: { orbit?: (azimuth: number) => void; zoom?: (fraction: number) => void; resetLayers?: () => void } = {}
