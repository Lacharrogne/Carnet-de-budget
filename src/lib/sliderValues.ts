/**
 * Curseurs (`PopSlider`) : place d'une valeur sur la piste et crans.
 * Tout est pur et testé.
 */

export type SliderZone = { label: string; tone: 'calm' | 'mid' | 'hot' }

/** Courbe des longues plages : les petites valeurs prennent plus de place. */
export const LONG_RANGE_CURVE = 1.6

/** Ramène une valeur dans [min, max] et sur le pas le plus proche. Les deux bouts restent atteignables. */
export function snapToStep(value: number, min: number, max: number, step: number): number {
  if (value >= max) return max
  if (value <= min) return min
  const snapped = Math.round(value / step) * step
  // Arrondi d'affichage : 0,1 + 0,2 ne doit pas donner 0,30000000000000004.
  return Math.round(Math.min(max, Math.max(min, snapped)) * 100) / 100
}

/** Place d'une valeur sur la piste (0 à 1). */
export function shareOfValue(value: number, min: number, max: number, curve = 1): number {
  if (max <= min) return 0
  return Math.min(1, Math.max(0, (value - min) / (max - min))) ** (1 / curve)
}

/** L'inverse de `shareOfValue`. */
export function valueAtShare(share: number, min: number, max: number, curve = 1): number {
  return min + Math.min(1, Math.max(0, share)) ** curve * (max - min)
}

/**
 * Valeur suivante quand on garde − ou + appuyé : cran par cran d'abord, puis
 * par 5 crans sur des valeurs rondes quand la plage est longue.
 */
export function repeatTarget(value: number, direction: 1 | -1, step: number, count: number, span: number): number {
  if (count < 10 || span / step < 60) return value + direction * step
  const stride = step * 5
  const steps = value / stride
  const from = direction > 0 ? Math.floor(steps + 1e-6) : Math.ceil(steps - 1e-6)
  return (from + direction) * stride
}
