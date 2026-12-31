import { PRIVACY_URL, TERMS_URL } from '../../lib/terms'

const LINK = 'font-black text-(--brand-deep)! underline!'

/** Case obligatoire pour créer un compte. Identique dans les 3 carnets, même texte que lescarnets.app. */
export function TermsCheckbox({
  checked,
  onChange,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm font-semibold leading-6 text-slate-700">
      <input
        type="checkbox"
        required
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 h-5 w-5 shrink-0 accent-(--brand-deep)"
      />
      <span>
        J’accepte les{' '}
        <a href={TERMS_URL} target="_blank" rel="noopener noreferrer" className={LINK}>
          conditions d’utilisation
        </a>{' '}
        et la{' '}
        <a href={PRIVACY_URL} target="_blank" rel="noopener noreferrer" className={LINK}>
          politique de confidentialité
        </a>
        .
      </span>
    </label>
  )
}
