import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'

import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/useAuth'
import {
  buildFeedbackRow,
  FEEDBACK_MESSAGE_MAX,
  FEEDBACK_PUBLIC_NAME_MAX,
  isMissingColumnError,
  withoutPublicFields,
  type FeedbackKind,
} from '../lib/feedbackRules'

/**
 * Page « Avis » : un bug, une idée, un coup de cœur. Les avis arrivent dans
 * la table partagée `feedback` (migration 0021, dépôt vitrine-carnet) et se
 * lisent dans la console d'administration de la vitrine.
 */

const APP = 'budget' as const
const DRAFT_KEY = 'budget-feedback-draft'
const DRAFT_TTL_MS = 12 * 60 * 60 * 1000

const KINDS: { value: FeedbackKind; emoji: string; label: string; placeholder: string }[] = [
  { value: 'bug', emoji: '🐞', label: 'Un problème', placeholder: 'Que s’est-il passé ? Sur quelle page, et qu’attendiez-vous ?' },
  { value: 'idea', emoji: '💡', label: 'Une idée', placeholder: 'Qu’est-ce qui vous simplifierait la vie ?' },
  { value: 'praise', emoji: '❤️', label: 'J’aime bien', placeholder: 'Qu’est-ce qui vous plaît le plus ?' },
  { value: 'other', emoji: '💬', label: 'Autre chose', placeholder: 'Dites-nous tout.' },
]

const ERRORS = {
  'empty-message': 'Écrivez quelques mots avant d’envoyer.',
  'message-too-long': `Le message dépasse ${FEEDBACK_MESSAGE_MAX} caractères.`,
  'invalid-email': 'Cette adresse e-mail ne semble pas valide.',
} as const

function loadDraft(): string {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (!raw) return ''
    const draft = JSON.parse(raw) as { message?: string; savedAt?: number }
    if (!draft.savedAt || Date.now() - draft.savedAt > DRAFT_TTL_MS) return ''
    return typeof draft.message === 'string' ? draft.message : ''
  } catch {
    return ''
  }
}

function saveDraft(message: string) {
  try {
    if (message.trim()) {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ message, savedAt: Date.now() }))
    } else {
      localStorage.removeItem(DRAFT_KEY)
    }
  } catch {
    /* stockage indisponible (navigation privée) : tant pis pour le brouillon */
  }
}

export default function FeedbackPage() {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const userEmail = user?.email ?? null
  const location = useLocation()
  const fromPath = (location.state as { from?: string } | null)?.from ?? null

  const [kind, setKind] = useState<FeedbackKind>('idea')
  const [rating, setRating] = useState<number | null>(null)
  const [message, setMessage] = useState(loadDraft)
  const [wantsReply, setWantsReply] = useState(false)
  const [email, setEmail] = useState(userEmail ?? '')
  const [publicConsent, setPublicConsent] = useState(false)
  const [publicName, setPublicName] = useState('')
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState('')

  useEffect(() => {
    document.title = 'Votre avis — Carnet de budget'
  }, [])

  useEffect(() => {
    saveDraft(message)
  }, [message])

  const currentKind = KINDS.find((item) => item.value === kind) ?? KINDS[1]

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (status === 'sending') return

    const result = buildFeedbackRow(
      { kind, rating, message, contactEmail: wantsReply ? email : '', publicConsent, publicName },
      { app: APP, userId, path: fromPath },
    )
    if (!result.ok) {
      setError(ERRORS[result.error])
      return
    }

    setStatus('sending')
    setError('')
    let { error: insertError } = await supabase.from('feedback').insert(result.row)
    // Base pas encore migrée (0023) : on garde le message, sans la publication.
    if (insertError && result.row.public_consent && isMissingColumnError(insertError)) {
      ;({ error: insertError } = await supabase.from('feedback').insert(withoutPublicFields(result.row)))
    }

    if (insertError) {
      console.error(insertError)
      setStatus('idle')
      setError('L’envoi n’a pas abouti. Votre message est conservé : réessayez dans un instant.')
      return
    }

    saveDraft('')
    setMessage('')
    setRating(null)
    setPublicConsent(false)
    setPublicName('')
    setStatus('sent')
  }

  if (status === 'sent') {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <div className="rounded-[2rem] bg-white p-6 shadow-sm ring-1 ring-stone-200 sm:p-10 text-center">
          <p className="text-5xl" aria-hidden="true">💌</p>
          <h1 className="text-3xl font-black leading-tight text-stone-950 sm:text-4xl mt-4">Merci !</h1>
          <p className="text-base leading-7 text-stone-600 mx-auto mt-3 max-w-md">Votre avis est bien arrivé. Chaque message est lu, et c’est comme ça que le carnet s’améliore.</p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <button type="button" onClick={() => setStatus('idle')} className="inline-flex items-center justify-center rounded-full bg-white px-7 py-3.5 font-black text-stone-800 ring-1 ring-stone-200 transition hover:bg-stone-50">
              Envoyer un autre avis
            </button>
            <Link to={fromPath ?? '/'} className="inline-flex items-center justify-center rounded-full bg-emerald-700 px-7 py-3.5 font-black text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-60">
              Retour au budget
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="rounded-[2rem] bg-white p-6 shadow-sm ring-1 ring-stone-200 sm:p-10">
        <p className="text-sm font-black uppercase tracking-wide text-emerald-700">Votre avis</p>
        <h1 className="text-3xl font-black leading-tight text-stone-950 sm:text-4xl mt-3">Aidez-nous à améliorer le Carnet de budget</h1>
        <p className="text-base leading-7 text-stone-600 mt-3 max-w-2xl">Un bug, une idée, un coup de cœur ? Chaque message est lu par la personne qui fabrique Les Carnets. Deux minutes suffisent.</p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-7" noValidate>
          <fieldset>
            <legend className="text-sm font-black text-stone-900">De quoi voulez-vous nous parler ?</legend>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {KINDS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setKind(item.value)}
                  aria-pressed={kind === item.value}
                  className={kind === item.value ? 'flex flex-col items-center gap-1 rounded-2xl bg-emerald-700 px-3 py-4 text-sm font-black text-white shadow-sm ring-2 ring-emerald-700' : 'flex flex-col items-center gap-1 rounded-2xl bg-stone-50 px-3 py-4 text-sm font-bold text-stone-700 ring-1 ring-stone-200 transition hover:ring-emerald-300'}
                >
                  <span className="text-2xl" aria-hidden="true">{item.emoji}</span>
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-sm font-black text-stone-900">
              Votre note pour ce carnet <span className="text-sm font-semibold text-stone-500">(facultatif)</span>
            </legend>
            <div className="mt-2 flex gap-1">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRating(rating === value ? null : value)}
                  aria-label={`${value} sur 5`}
                  aria-pressed={rating !== null && value <= rating}
                  className={`h-11 w-11 rounded-full text-3xl leading-none transition ${
                    rating !== null && value <= rating ? 'text-amber-500' : 'text-stone-300 hover:text-amber-300'
                  }`}
                >
                  ★
                </button>
              ))}
            </div>
          </fieldset>

          <label className="block">
            <span className="text-sm font-black text-stone-900">Votre message</span>
            <textarea
              value={message}
              onChange={(event) => {
                setMessage(event.target.value)
                setError('')
              }}
              rows={6}
              maxLength={FEEDBACK_MESSAGE_MAX}
              placeholder={currentKind.placeholder}
              className="w-full rounded-2xl bg-white px-4 py-3.5 font-semibold text-stone-900 ring-2 ring-slate-900 outline-none transition placeholder:text-stone-400 focus:bg-white focus:shadow-md mt-2 resize-y"
            />
            <span className="text-sm font-semibold text-stone-500 mt-1 block text-right">
              {message.length} / {FEEDBACK_MESSAGE_MAX}
            </span>
          </label>

          <div>
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={wantsReply}
                onChange={(event) => setWantsReply(event.target.checked)}
                className="mt-1 h-5 w-5 accent-emerald-700"
              />
              <span className="text-base leading-7 text-stone-600">Je souhaite une réponse par e-mail</span>
            </label>
            {wantsReply && (
              <input
                type="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value)
                  setError('')
                }}
                autoComplete="email"
                aria-label="Adresse e-mail pour la réponse"
                placeholder="prenom@exemple.fr"
                className="w-full rounded-2xl bg-white px-4 py-3.5 font-semibold text-stone-900 ring-2 ring-slate-900 outline-none transition placeholder:text-stone-400 focus:bg-white focus:shadow-md mt-3"
              />
            )}
          </div>

          <div>
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={publicConsent}
                onChange={(event) => setPublicConsent(event.target.checked)}
                className="mt-1 h-5 w-5 accent-emerald-700"
              />
              <span className="text-base leading-7 text-stone-600">J’accepte que mon avis soit affiché sur le site des Carnets (sans mon e-mail)</span>
            </label>
            {publicConsent && (
              <input
                type="text"
                value={publicName}
                onChange={(event) => setPublicName(event.target.value)}
                maxLength={FEEDBACK_PUBLIC_NAME_MAX}
                autoComplete="given-name"
                aria-label="Prénom ou pseudo affiché (facultatif)"
                placeholder="Prénom ou pseudo affiché (facultatif)"
                className="w-full rounded-2xl bg-white px-4 py-3.5 font-semibold text-stone-900 ring-2 ring-slate-900 outline-none transition placeholder:text-stone-400 focus:bg-white focus:shadow-md mt-3"
              />
            )}
          </div>

          {error && (
            <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
              {error}
            </p>
          )}

          <button type="submit" disabled={status === 'sending'} className="inline-flex items-center justify-center rounded-full bg-emerald-700 px-7 py-3.5 font-black text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-60 w-full sm:w-auto">
            {status === 'sending' ? 'Envoi…' : 'Envoyer mon avis'}
          </button>
        </form>
      </div>
    </div>
  )
}
