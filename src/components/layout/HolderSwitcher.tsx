import { Users } from 'lucide-react'

import { useBudgetData } from '../../context/useBudgetData'
import { useHolderFilter } from '../../context/useHolderFilter'
import { ALL_HOLDERS, getDistinctHolders } from '../../lib/holderFilter'

/**
 * Filtre global « par personne » : n'apparaît que si au moins deux titulaires
 * de comptes existent (sinon inutile). Filtre les pages selon le titulaire.
 */
export default function HolderSwitcher() {
  const { accounts } = useBudgetData()
  const { selectedHolder, setSelectedHolder } = useHolderFilter()

  const holders = getDistinctHolders(accounts)

  if (holders.length < 2) {
    return null
  }

  return (
    <label className="pop-icon-button px-3 lg:max-xl:px-2">
      <Users className="hidden h-4 w-4 shrink-0 text-emerald-700 sm:block lg:max-xl:hidden" />
      <span className="sr-only">Filtrer par titulaire</span>
      <select
        value={selectedHolder}
        onChange={(event) => setSelectedHolder(event.target.value)}
        aria-label="Filtrer par titulaire"
        className="max-w-[4.5rem] sm:pl-0 bg-transparent bg-[position:right_center] text-sm font-bold outline-none sm:max-w-[7.5rem] lg:max-xl:max-w-[4.5rem]"
      >
        <option value={ALL_HOLDERS}>Tous</option>
        {holders.map((holder) => (
          <option key={holder} value={holder}>
            {holder}
          </option>
        ))}
      </select>
    </label>
  )
}
