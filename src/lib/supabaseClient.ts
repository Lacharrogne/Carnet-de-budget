import { createClient } from '@supabase/supabase-js'

import { createOfflineAccess } from './offlineAccess'
import { isSharedDomain, sharedAuthStorage } from './sharedAuthStorage'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL

// On accepte les différents noms de clé publique rencontrés selon les
// environnements (Vercel, local, CI) pour éviter un crash au démarrage.
const supabasePublishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  import.meta.env.VITE_SUPABASE_KEY ??
  import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl) {
  throw new Error('La variable VITE_SUPABASE_URL est manquante.')
}

if (!supabasePublishableKey) {
  throw new Error(
    'La clé Supabase est manquante (VITE_SUPABASE_PUBLISHABLE_KEY, VITE_SUPABASE_KEY ou VITE_SUPABASE_ANON_KEY).',
  )
}

// Aucune table en `copies` : un solde relu dans une copie fausserait le suivant.
// Les copies du carnet, pour l'affichage seul, sont dans `budgetCopy.ts`.
const offline = createOfflineAccess({
  url: supabaseUrl,
  key: supabasePublishableKey,
  storage: () => (isSharedDomain() ? sharedAuthStorage : window.localStorage),
})

export const { readStoredUser, readStoredSession } = offline

// Sur `*.lescarnets.app`, la session est partagée entre les sous-domaines
// (SSO) via un cookie sur le domaine racine ; ailleurs, comportement par défaut.
const authOptions = isSharedDomain()
  ? {
      global: { fetch: offline.fetch },
      auth: {
        storage: sharedAuthStorage,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    }
  : { global: { fetch: offline.fetch } }

export const supabase = offline.attach(
  createClient(supabaseUrl, supabasePublishableKey, authOptions),
)
