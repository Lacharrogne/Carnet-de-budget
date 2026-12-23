import { useDemoMode } from '../../context/DemoModeContext'

/** Bandeau permanent du mode démo : rappelle que rien n'est enregistré. */
export default function DemoBanner() {
  const { isDemo, exitDemo } = useDemoMode()
  if (!isDemo) return null

  return (
    <section aria-label="Mode démo" className="pop-demo">
      <div className="pop-demo-row">
        <p>
          <span className="font-black">Mode démo&nbsp;:</span> des chiffres
          d'exemple pour tester. Rien n'est enregistré.
        </p>
        <button
          type="button"
          onClick={exitDemo}
          className="pop-btn pop-btn-primary pop-btn-sm"
        >
          Créer mon carnet (14 jours offerts)
        </button>
      </div>
    </section>
  )
}
