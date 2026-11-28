import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

// Aligned with viewer3d/vite.config.ts: GitHub Pages base in production, '/' in dev.
// The 3D atlas assets (GLB + registry.json) are served from viewer3d/public without copying them.
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: mode === 'production' ? '/neuro-localizer/' : '/',
  publicDir: fileURLToPath(new URL('../viewer3d/public', import.meta.url)),
  resolve: {
    // viewer3d/ and algo/ sources are imported directly; force a single copy of React/Three.
    dedupe: ['react', 'react-dom', 'three', '@react-three/fiber', '@react-three/drei'],
  },
  server: { fs: { allow: ['..'] } },
  build: { chunkSizeWarningLimit: 1500 },
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
  },
}))
