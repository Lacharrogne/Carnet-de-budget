import { defineConfig } from '@playwright/test'

/**
 * Gestes importants rejoués dans un vrai navigateur (`npm run e2e`), sur le site
 * construit comme pour la mise en ligne. Fichier identique dans les 3 carnets.
 */
const OUT = 'node_modules/.e2e'
const PORT = Number(process.env.E2E_PORT ?? 4199)

export default defineConfig({
  testDir: 'e2e',
  outputDir: `${OUT}/results`,
  timeout: 60_000,
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // Un essai de plus sur la machine de GitHub, plus lente. Il reste signalé « flaky ».
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    // Un téléphone : c'est là que les carnets servent le plus.
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    contextOptions: { reducedMotion: 'reduce' },
    actionTimeout: 10_000,
    screenshot: 'only-on-failure',
    trace: process.env.CI ? 'on-first-retry' : 'off',
  },
  webServer: {
    command: `npx vite build --outDir ${OUT}/site --emptyOutDir && npx vite preview --config e2e/vite.preview.ts --outDir ${OUT}/site --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    env: { VITE_SUPABASE_URL: 'https://demo.supabase.co', VITE_SUPABASE_ANON_KEY: 'demo' },
    timeout: 90_000,
  },
})
