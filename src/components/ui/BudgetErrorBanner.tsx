import { AlertTriangle, X } from 'lucide-react'

/**
 * Bandeau d'erreur réutilisable pour les opérations de données (Supabase).
 * Affiche un message clair et permet de le fermer.
 */
export default function BudgetErrorBanner({
  message,
  onClose,
}: {
  message: string
  onClose: () => void
}) {
  return (
    <section
      role="alert"
      className="border-rose-100 bg-rose-50 text-rose-900 rounded-3xl shadow-sm p-5 md:p-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="p-3 text-rose-700 rounded-2xl border border-stone-200 bg-white">
            <AlertTriangle className="h-5 w-5" />
          </div>

          <div>
            <p className="text-sm font-semibold text-rose-700">
              Une erreur est survenue
            </p>

            <p className="mt-1 text-sm leading-6 text-rose-800">{message}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-full bg-white p-2 text-rose-600 transition hover:bg-rose-100"
          aria-label="Fermer l’erreur"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </section>
  )
}
