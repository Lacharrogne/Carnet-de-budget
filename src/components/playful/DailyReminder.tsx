import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import {
  MAX_REMINDERS,
  markShownToday,
  readLastShownDay,
  shouldShowReminders,
  toDayKey,
  useRemindersSetting,
  type Reminder,
} from '../../lib/reminders'

const APPEAR_DELAY_MS = 1200

/**
 * Rappels du jour : une fois par jour, Chloé surgit en bas de l'écran avec
 * ce qui arrive. Se ferme au bouton, à Échap, ou en suivant un lien.
 * À poser sur la page d'accueil du carnet, avec les rappels déjà calculés.
 */
export default function DailyReminder({ reminders }: { reminders: Reminder[] }) {
  const [setting] = useRemindersSetting()
  const [open, setOpen] = useState(false)
  const visible = reminders.slice(0, MAX_REMINDERS)
  const hasReminders = visible.length > 0

  useEffect(() => {
    if (!hasReminders) return
    const today = toDayKey(new Date())
    if (!shouldShowReminders(visible, readLastShownDay(), today, setting)) return
    const timer = window.setTimeout(() => {
      markShownToday(today)
      setOpen(true)
    }, APPEAR_DELAY_MS)
    return () => window.clearTimeout(timer)
    // Les rappels sont recalculés à chaque rendu : seule leur présence compte.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasReminders, setting])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!open || !hasReminders) return null

  return (
    <div className="daily-reminder print:hidden" role="dialog" aria-labelledby="daily-reminder-title">
      <img
        src="/chloe-buste.svg"
        alt=""
        aria-hidden="true"
        draggable={false}
        className="daily-reminder-chloe"
      />
      <div className="daily-reminder-card">
        <p id="daily-reminder-title" className="daily-reminder-title">
          Petit rappel du jour
        </p>
        <ul className="daily-reminder-list">
          {visible.map((reminder) => (
            <li key={reminder.id}>
              {reminder.href ? (
                <a
                  href={reminder.href}
                  onClick={() => setOpen(false)}
                  className="daily-reminder-item is-link"
                >
                  <span aria-hidden="true">{reminder.emoji}</span>
                  <span>{reminder.text}</span>
                </a>
              ) : reminder.to ? (
                <Link
                  to={reminder.to}
                  onClick={() => setOpen(false)}
                  className="daily-reminder-item is-link"
                >
                  <span aria-hidden="true">{reminder.emoji}</span>
                  <span>{reminder.text}</span>
                </Link>
              ) : (
                <span className="daily-reminder-item">
                  <span aria-hidden="true">{reminder.emoji}</span>
                  <span>{reminder.text}</span>
                </span>
              )}
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setOpen(false)} className="daily-reminder-close">
          Merci Chloé&nbsp;!
        </button>
      </div>
    </div>
  )
}
