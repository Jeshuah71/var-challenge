/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages serves a project site from /<repository>/. Every asset URL
  // and import.meta.env.BASE_URL follow this. Share links use the page's own
  // URL, so they include it automatically.
  base: '/var-challenge/',
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react()],
  test: {
    // Engine and game logic are pure TypeScript, so Node is the default.
    // UI tests opt in to a DOM per file with `// @vitest-environment jsdom`.
    environment: 'node',
    // Unit and integration tests sit next to their source files. Playwright
    // specs in e2e/ use their own runner and must not be picked up here.
    include: ['src/**/*.test.{ts,tsx}'],
    // Browser API stubs for jsdom files. Inert in the node environment.
    setupFiles: ['src/ui/test/setup.ts'],
  },
})
