import { CURSOR_OPTIONS, useCursorPreference } from '../../lib/cursorPreference'

/**
 * Sélecteur du curseur : le curseur signature « Gant doré », la « Pièce d’or »
 * ou le curseur normal. Enregistré sur cet appareil, appliqué immédiatement.
 */
export default function CursorSelector() {
  const { cursor, setCursor } = useCursorPreference()

  return (
    <section
      aria-labelledby="cursor-selector-title"
      // Écran tactile seul (téléphone, tablette) : pas de curseur, rien à régler.
      className="[@media(hover:none)]:hidden rounded-[2rem] border border-stone-200 bg-white p-6 shadow-sm"
    >
      <p className="text-sm font-bold text-emerald-700">Apparence</p>
      <h2
        id="cursor-selector-title"
        className="mt-1 font-display text-xl font-bold text-slate-950"
      >
        Curseur de la souris
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        Choisissez le gant doré, la pièce d’or ou le curseur normal.
      </p>

      <div
        role="radiogroup"
        aria-label="Choix du curseur"
        className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3"
      >
        {CURSOR_OPTIONS.map((option) => {
          const selected = cursor === option.id

          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setCursor(option.id)}
              className={`flex items-center gap-4 rounded-[1.5rem] border-2 border-slate-900 p-4 text-left transition ${
                selected ? 'bg-emerald-100 shadow-md' : 'bg-white hover:-translate-y-0.5'
              }`}
            >
              <span
                aria-hidden="true"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-slate-900 bg-white text-2xl"
              >
                {option.previewSrc ? (
                  <img src={option.previewSrc} alt="" className="h-8 w-8" />
                ) : (
                  '🖱️'
                )}
              </span>

              <span className="min-w-0">
                <span className="block font-bold text-slate-950">{option.label}</span>
                <span className="mt-0.5 block text-sm text-slate-600">
                  {option.description}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
