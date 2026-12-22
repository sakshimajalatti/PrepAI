/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react() , tailwindcss()],

  // Vitest (Phase 4) reuses this config: same plugins and JSX handling as the real build.
  test: {
    environment: 'jsdom', // a simulated browser DOM inside Node
    setupFiles: ['./src/test/setup.js'],
    css: false,
    restoreMocks: true,
  },
})
