import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative base: one build serves https://neurospot.es/ and https://jerry-master.github.io/neuro-localizer/. BASE_PATH overrides it.
export default defineConfig(() => ({
  plugins: [react()],
  base: process.env.BASE_PATH ?? './',
}))
