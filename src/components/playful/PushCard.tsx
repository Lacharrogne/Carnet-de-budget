import { useEffect, useState } from 'react'

import {
  changePushHour,
  disablePush,
  enablePush,
  getPushSupport,
  isPushAvailable,
  readPushChoice,
  type Carnet,
  type PushDb,
} from '../../lib/push'

const HOURS = Array.from({ length: 17 }, (_, index) => index + 6)

type PushCardProps = {
  db: PushDb
  carnet: Carnet
  userId: string
  /** Ce qui sera envoyé, et quand. */
  description: string
  defaultHour: number
  tutoiement?: boolean
}

/**
 * Interrupteur « Notifications sur cet appareil » (coupé par défaut), avec
 * l'heure. Fichier identique dans les 3 carnets.
 */
export default function PushCard({
  db,
  carnet,
  userId,
  description,
  defaultHour,
  tutoiement = false,
}: PushCardProps) {
  const [isAvailable, setIsAvailable] = useState(false)
  const [support, setSupport] = useState(getPushSupport)
  const [choice, setChoice] = useState(() => readPushChoice(userId))
  const [isBusy, setIsBusy] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let isCurrent = true
    isPushAvailable(db).then(
      (value) => isCurrent && setIsAvailable(value),
      () => undefined,
    )
    return () => {
      isCurrent = false
    }
  }, [db])

  if (!isAvailable || support === 'none') return null

  const say = (tu: string, vous: string) => (tutoiement ? tu : vous)
  const isOn = support === 'ready' && choice !== null && Notification.permission === 'granted'

  async function run(action: () => Promise<string>) {
    setIsBusy(true)
    setMessage('')
    try {
      setMessage(await action())
    } catch (error) {
      console.error(error)
      setMessage(
        say(
          'Le changement n’a pas pu être enregistré. Vérifie ta connexion et réessaie.',
          'Le changement n’a pas pu être enregistré. Vérifiez votre connexion et réessayez.',
        ),
      )
    } finally {
      setSupport(getPushSupport())
      setChoice(readPushChoice(userId))
      setIsBusy(false)
    }
  }

  const toggle = () =>
    run(async () => {
      if (isOn) {
        await disablePush(db)
        return ''
      }
      const isAccepted = await enablePush(db, carnet, userId, choice?.hour ?? defaultHour)
      return isAccepted
        ? 'C’est activé. Une première notification arrive pour vérifier.'
        : 'Notifications refusées : rien n’est activé.'
    })

  const changeHour = (hour: number) =>
    run(async () => {
      await changePushHour(db, carnet, userId, hour)
      return ''
    })

  return (
    <section aria-labelledby="push-card-title" className="pop-card">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="pop-eyebrow">Rappels</p>
          <h2 id="push-card-title" className="mt-1 text-xl">
            Notifications sur cet appareil
          </h2>
          <p className="mt-1 text-sm opacity-80">{description}</p>
        </div>

        {support === 'ready' && (
          <button
            type="button"
            role="switch"
            aria-checked={isOn}
            aria-labelledby="push-card-title"
            disabled={isBusy}
            onClick={() => void toggle()}
            className="relative mt-1 inline-flex h-8 w-14 shrink-0 items-center rounded-full border-2 border-current transition disabled:opacity-60"
            style={{ background: isOn ? 'var(--brand)' : '#fff' }}
          >
            <span
              aria-hidden="true"
              className={`inline-block h-5 w-5 rounded-full border-2 border-current bg-white transition-transform ${
                isOn ? 'translate-x-7' : 'translate-x-1'
              }`}
            />
          </button>
        )}
      </div>

      {support === 'install-first' && (
        <p className="mt-3 text-sm font-bold">
          {say(
            'Sur iPhone et iPad, ajoute d’abord le carnet à ton écran d’accueil (bouton Partager, puis « Sur l’écran d’accueil »), ouvre-le de là et reviens ici.',
            'Sur iPhone et iPad, ajoutez d’abord le carnet à votre écran d’accueil (bouton Partager, puis « Sur l’écran d’accueil »), ouvrez-le de là et revenez ici.',
          )}
        </p>
      )}

      {support === 'blocked' && (
        <p className="mt-3 text-sm font-bold">
          {say(
            'Les notifications de ce carnet sont bloquées. Autorise-les dans les réglages du navigateur ou du téléphone, puis recharge la page.',
            'Les notifications de ce carnet sont bloquées. Autorisez-les dans les réglages du navigateur ou du téléphone, puis rechargez la page.',
          )}
        </p>
      )}

      {isOn && (
        <label className="mt-4 flex flex-wrap items-center gap-3 text-sm font-bold">
          Heure du rappel
          <select
            value={choice.hour}
            disabled={isBusy}
            onChange={(event) => void changeHour(Number(event.target.value))}
            className="pop-field"
            style={{ width: 'auto' }}
          >
            {HOURS.map((hour) => (
              <option key={hour} value={hour}>
                {hour} h
              </option>
            ))}
          </select>
        </label>
      )}

      {message && (
        <p role="status" className="mt-3 text-sm font-bold">
          {message}
        </p>
      )}
    </section>
  )
}
