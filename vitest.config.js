// Tests unitaires du frontend :  yarn test
// (config séparée de vite.config.js : pas de HTTPS ni de proxy pendant les tests)
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Node 25+ has its own global localStorage, which hides the jsdom one and throws
// "Cannot initialize local storage without a --localstorage-file path".
// Turn it off in the test workers (the flag exists since Node 22).
const nodeMajor = Number(process.versions.node.split('.')[0])
const execArgv = nodeMajor >= 22 ? ['--no-experimental-webstorage'] : []

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.js'],
    include: ['src/**/*.test.{js,jsx}'],
    css: false,
    poolOptions: { forks: { execArgv } },
  },
})
