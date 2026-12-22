import { useEffect, useRef, useState, type ReactNode } from 'react'
import { isPlayfulActive } from '../../lib/playful'
import { repeatTarget, shareOfValue, snapToStep, valueAtShare, type SliderZone } from '../../lib/sliderValues'

/** Taille du bouton glissant, reprise par le CSS du curseur natif (`.pop-slider-input`). */
const THUMB = 32
/** Finesse de la piste : bien plus que de pixels à l'écran, le pas est appliqué ensuite. */
const TRACK = 2000

type TextEntry = {
  /** Texte en cours de frappe : la valeur affichée ensuite est exacte, même entre deux crans. */
  value: string
  onChange: (value: string) => void
  inputMode?: 'text' | 'numeric' | 'decimal'
  placeholder?: string
}

export type PopSliderProps = {
  label: string
  /** `null` : pas encore réglé (le curseur attend au milieu, en grisé). */
  value: number | null
  min: number
  max: number
  step: number
  /** Plus de 1 : les petites valeurs prennent plus de place sur la piste (longues plages). */
  curve?: number
  /** Position du curseur tant que la valeur n'est pas réglée. */
  restingValue?: number
  format: (value: number) => string
  onChange: (value: number) => void
  /** Ce que la valeur veut dire. */
  zone?: (value: number) => SliderZone | null
  /** Repère posé sur la piste (moyenne, mensualité…), expliqué par `hint`. */
  marker?: { value: number; label: string } | null
  /** Une ligne d'explication sous le curseur (ce que la valeur change, ce que dit le repère). */
  hint?: ReactNode
  /** Saisie au clavier en touchant la valeur, pour un montant exact ou hors de la plage. */
  text?: TextEntry
  /** Texte quand la valeur n'est pas réglée. */
  emptyLabel?: string
  /** Petits points sur chaque cran (pour les plages courtes). */
  ticks?: boolean
}

const FILL_BY_TONE: Record<SliderZone['tone'], string> = {
  calm: 'bg-emerald-300',
  mid: 'bg-emerald-400',
  hot: 'bg-amber-300',
}

const CHIP_BY_TONE: Record<SliderZone['tone'], string> = {
  calm: 'bg-emerald-50 text-emerald-700',
  mid: 'bg-emerald-100 text-emerald-800',
  hot: 'bg-amber-300 text-slate-900',
}

function vibrate(duration: number) {
  if (!isPlayfulActive()) return
  try {
    navigator.vibrate?.(duration)
  } catch {
    // Certains navigateurs refusent la vibration hors geste : sans importance.
  }
}

/**
 * Curseur « Pop autocollant » : piste épaisse cernée d'encre, bouton qui
 * penche dans le sens du geste, valeur qui saute à chaque cran, bulle au-dessus
 * du doigt pendant le glissement. Sous le capot, un vrai `<input type="range">`
 * transparent : clavier, lecteur d'écran et tactile fonctionnent tels quels.
 */
export function PopSlider({
  label,
  value,
  min,
  max,
  step,
  curve = 1,
  restingValue,
  format,
  onChange,
  zone,
  marker,
  text,
  emptyLabel = 'À régler',
  ticks = false,
  hint,
}: PopSliderProps) {
  const isSet = value !== null
  // La valeur tapée reste exacte : seuls les gestes sur la piste suivent le pas.
  const exact = value ?? snapToStep(restingValue ?? (min + max) / 2, min, max, step)
  const position = Math.min(max, Math.max(min, exact))
  const percent = shareOfValue(position, min, max, curve) * 100
  const currentZone = isSet && zone ? zone(exact) : null

  const [dragging, setDragging] = useState(false)
  const [tilt, setTilt] = useState(0)
  const [editing, setEditing] = useState(false)
  const tiltTimer = useRef<number | undefined>(undefined)
  const repeatTimer = useRef<number | undefined>(undefined)
  // Valeur courante lue par la répétition des boutons (la fermeture la figerait).
  const latest = useRef(exact)
  useEffect(() => {
    latest.current = exact
  }, [exact])

  // Le doigt peut se relever hors du curseur : on écoute toute la page.
  useEffect(() => {
    if (!dragging) return
    const stop = () => setDragging(false)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
    return () => {
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
    }
  }, [dragging])

  useEffect(
    () => () => {
      window.clearTimeout(tiltTimer.current)
      window.clearTimeout(repeatTimer.current)
    },
    [],
  )

  const commit = (raw: number) => {
    const next = snapToStep(raw, min, max, step)
    const before = latest.current
    if (isSet && next === before) return
    latest.current = next

    // Le bouton penche dans le sens du geste, puis se redresse.
    setTilt(next > before ? 14 : next < before ? -14 : 0)
    window.clearTimeout(tiltTimer.current)
    tiltTimer.current = window.setTimeout(() => setTilt(0), 160)

    if (zone && isSet && zone(before)?.label !== zone(next)?.label) vibrate(8)
    onChange(next)
  }

  const stopRepeat = () => window.clearTimeout(repeatTimer.current)
  /** Au-delà de la plage (valeur tapée), + ne ramène pas la valeur en arrière. */
  const nudge = (target: number, direction: 1 | -1) => {
    if (direction > 0 ? latest.current >= max : latest.current <= min) {
      if (!isSet) commit(target)
      return
    }
    commit(target)
  }
  const startRepeat = (direction: 1 | -1) => {
    nudge(latest.current + direction * step, direction)
    const again = (delay: number, count: number) => {
      repeatTimer.current = window.setTimeout(() => {
        nudge(repeatTarget(latest.current, direction, step, count, max - min), direction)
        again(70, count + 1)
      }, delay)
    }
    again(380, 0)
  }

  const display = isSet ? format(exact) : emptyLabel

  const stepButton = (direction: 1 | -1) => (
    <button
      type="button"
      aria-label={`${label} : ${direction > 0 ? 'plus' : 'moins'}`}
      onPointerDown={(event) => {
        event.preventDefault()
        startRepeat(direction)
      }}
      onPointerUp={stopRepeat}
      onPointerLeave={stopRepeat}
      onPointerCancel={stopRepeat}
      onClick={(event) => {
        // Clavier (Entrée, Espace) : pas de pointeur, un seul cran.
        if (event.detail === 0) nudge(latest.current + direction * step, direction)
      }}
      onContextMenu={(event) => event.preventDefault()}
      className="flex h-9 w-9 shrink-0 select-none items-center justify-center rounded-full border-2 border-slate-900 bg-white text-lg font-black leading-none text-slate-900 shadow-sm transition active:translate-x-px active:translate-y-px active:bg-emerald-50 active:shadow-none"
    >
      {direction > 0 ? '+' : '−'}
    </button>
  )

  return (
    <div className="pop-slider min-w-0">
      <div className="flex min-h-9 items-center justify-between gap-2">
        <span className="text-sm font-bold text-slate-700">{label}</span>

        {editing && text ? (
          <input
            autoFocus
            value={text.value}
            inputMode={text.inputMode}
            placeholder={text.placeholder}
            enterKeyHint="done"
            onChange={(event) => text.onChange(event.target.value)}
            onBlur={() => setEditing(false)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === 'Escape') {
                event.preventDefault()
                setEditing(false)
              }
            }}
            aria-label={`${label} (saisie libre)`}
            className="w-28 rounded-full border-2 border-slate-900 bg-white px-3 py-1 text-right text-base font-black text-slate-900 outline-none focus:shadow-sm"
          />
        ) : (
          <button
            type="button"
            key={display}
            disabled={!text}
            onClick={() => setEditing(true)}
            title={text ? 'Toucher pour taper la valeur' : undefined}
            className={`pop-slider-value rounded-full px-3 py-1 font-display text-lg font-bold leading-tight ${
              isSet
                ? 'bg-emerald-500 text-slate-900 shadow-sm'
                : 'border-2 border-dashed border-slate-400 text-sm text-slate-500'
            }`}
          >
            {display}
          </button>
        )}
      </div>

      <div className="mt-1 flex items-center gap-2">
        {stepButton(-1)}

        <div className="relative h-11 min-w-0 flex-1">
          <div className="absolute inset-x-0 top-1/2 h-4 -translate-y-1/2 overflow-hidden rounded-full border-2 border-slate-900 bg-slate-100">
            <div
              className={`h-full rounded-full transition-[width,background-color] duration-150 ease-out ${
                isSet ? FILL_BY_TONE[currentZone?.tone ?? 'mid'] : 'bg-transparent'
              }`}
              style={{ width: `calc(${THUMB / 2}px + (100% - ${THUMB}px) * ${percent / 100})` }}
            />
          </div>

          {ticks && max > min
            ? Array.from({ length: Math.round((max - min) / step) + 1 }, (_, index) => {
                const tickValue = min + index * step
                const reached = isSet && tickValue <= position
                return (
                  <span
                    key={tickValue}
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors ${
                      reached ? 'bg-slate-900' : 'bg-slate-400'
                    }`}
                    style={{ left: `calc(${THUMB / 2}px + (100% - ${THUMB}px) * ${index / ((max - min) / step)})` }}
                  />
                )
              })
            : null}

          {marker && marker.value >= min && marker.value <= max ? (
            <span
              aria-hidden="true"
              title={marker.label}
              className="pointer-events-none absolute -top-1 flex -translate-x-1/2 flex-col items-center"
              style={{ left: `calc(${THUMB / 2}px + (100% - ${THUMB}px) * ${shareOfValue(marker.value, min, max, curve)})` }}
            >
              <span className="h-2.5 w-2.5 rotate-45 rounded-[3px] border-2 border-slate-900 bg-amber-300" />
              <span className="h-2 w-0.5 bg-slate-900" />
            </span>
          ) : null}

          <span
            aria-hidden="true"
            className={`pop-slider-thumb pointer-events-none absolute top-1/2 flex items-center justify-center rounded-full border-2 border-slate-900 bg-white shadow-sm ${
              isSet ? '' : 'opacity-70'
            }`}
            data-dragging={dragging ? 'true' : undefined}
            style={{
              width: THUMB,
              height: THUMB,
              left: `calc((100% - ${THUMB}px) * ${percent / 100})`,
              transform: `translateY(-50%) rotate(${tilt}deg) scale(${dragging ? 1.15 : 1})`,
            }}
          >
            <span className={`h-3 w-3 rounded-full ${isSet ? 'bg-emerald-500' : 'bg-slate-300'}`} />
          </span>

          {dragging ? (
            <span
              aria-hidden="true"
              className="pop-slider-bubble pointer-events-none absolute bottom-full mb-1 whitespace-nowrap rounded-full bg-slate-900 px-2.5 py-0.5 font-display text-sm font-bold text-white"
              style={{ left: `calc(${THUMB / 2}px + (100% - ${THUMB}px) * ${percent / 100})` }}
            >
              {format(position)}
            </span>
          ) : null}

          <input
            type="range"
            min={0}
            max={TRACK}
            step={1}
            value={Math.round((percent / 100) * TRACK)}
            aria-label={label}
            aria-valuetext={display}
            onChange={(event) => {
              commit(valueAtShare(Number(event.target.value) / TRACK, min, max, curve))
            }}
            onKeyDown={(event) => {
              // Les flèches avancent d'un vrai cran, pas d'un point de piste.
              const crans = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[event.key]
              if (crans === undefined) return
              event.preventDefault()
              nudge(latest.current + crans * step, crans > 0 ? 1 : -1)
            }}
            onPointerDown={() => {
              setDragging(true)
              // Un simple toucher sur le curseur gris valide la valeur proposée.
              if (!isSet) onChange(position)
            }}
            onPointerUp={() => setDragging(false)}
            onPointerCancel={() => setDragging(false)}
            onBlur={() => setDragging(false)}
            className="pop-slider-input absolute inset-0 m-0 h-full w-full cursor-pointer opacity-0"
          />
        </div>

        {stepButton(1)}
      </div>

      {currentZone ? (
        <p className="mt-1 flex justify-center">
          <span
            key={currentZone.label}
            className={`pop-slider-zone rounded-full px-2.5 py-0.5 text-xs font-black ${CHIP_BY_TONE[currentZone.tone]}`}
          >
            {currentZone.label}
          </span>
        </p>
      ) : null}

      {hint ? <p className="mt-1 text-center text-xs font-semibold leading-5 text-slate-500">{hint}</p> : null}
    </div>
  )
}
