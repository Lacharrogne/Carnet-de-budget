import { defineConfig } from 'vite'

// Sert le site construit avec les en-têtes de la vraie mise en ligne : sans
// `Vary: Origin`, qui empêcherait le service worker de rouvrir le carnet sans réseau.
export default defineConfig({ preview: { cors: false } })
