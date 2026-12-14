import { useDemoMode } from '../../context/DemoModeContext'

/** Bandeau permanent du mode démo : rappelle que rien n'est enregistré. */
export default function DemoBanner() {
  const { isDemo, exitDemo } = useDemoMode()
  if (!isDemo) return null

  return (
    <div className="sticky top-[env(safe-area-inset-top,0px)] z-40 border-b border-amber-200 bg-amber-50/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <p className="text-sm text-amber-900">
          <span className="font-black">Mode démo</span> — explorez librement,
          avec des chiffres d'exemple. Rien n'est enregistré.
        </p>
        <button
          type="button"
          onClick={exitDemo}
          className="rounded-full bg-emerald-700 px-4 py-1.5 text-sm font-black text-white transition hover:bg-emerald-800"
        >
          Créer mon carnet — 14 jours offerts
        </button>
      </div>
    </div>
  )
}
