import { Link } from 'react-router'
import { Plus, WalletCards } from 'lucide-react'

export function EmptyNetWorthGuide() {
  return (
    <section className="bg-amber-50 rounded-3xl shadow-sm p-5 md:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <div className="p-3 text-amber-700 rounded-2xl border border-stone-200 bg-white">
            <WalletCards className="h-6 w-6" />
          </div>

          <div>
            <p className="text-sm font-semibold text-amber-700">
              Patrimoine à construire
            </p>

            <h2 className="mt-1 text-xl text-amber-950">
              Créez votre premier compte pour commencer votre bilan
            </h2>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-amber-800">
              La page patrimoine devient vraiment utile quand vous ajoutez vos
              comptes, vos placements et éventuellement vos dettes. Elle calcule
              ensuite automatiquement ce que vous possédez réellement.
            </p>
          </div>
        </div>

        <Link
          to="/comptes"
          className="pop-btn pop-btn-primary"
        >
          <Plus className="h-4 w-4" />
          Créer un compte
        </Link>
      </div>
    </section>
  )
}
