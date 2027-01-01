import type { ReactNode } from 'react'
import { amountOf, amountStep, amountText, roundCeiling } from '../../lib/amounts'
import { LONG_RANGE_CURVE, type SliderZone } from '../../lib/sliderValues'
import { formatCurrency } from '../../utils/formatCurrency'
import { PopSlider } from './PopSlider'

/** Curseur d'un montant tenu en texte par le formulaire ; toucher la valeur permet de la taper au centime. */
export function AmountSlider({
  label,
  value,
  onChange,
  max,
  capped = false,
  restingValue,
  marker,
  zone,
  hint,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  max: number
  /** Le maximum est une vraie limite (reste d'une dette) : la plage ne s'agrandit pas. */
  capped?: boolean
  restingValue?: number
  marker?: { value: number; label: string } | null
  zone?: (value: number) => SliderZone | null
  hint?: ReactNode
}) {
  const amount = amountOf(value)
  const range = !capped && amount !== null && amount > max ? roundCeiling(amount) : max

  return (
    <PopSlider
      label={label}
      value={amount}
      min={0}
      max={range}
      step={amountStep(range)}
      curve={LONG_RANGE_CURVE}
      restingValue={restingValue}
      format={formatCurrency}
      onChange={(next) => onChange(amountText(next))}
      marker={marker}
      zone={zone}
      hint={hint}
      text={{ value, onChange, inputMode: 'decimal', placeholder: 'Montant' }}
    />
  )
}
