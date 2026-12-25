import { useEffect, useState } from 'react'
import { Check, Copy, Link2, LogOut, Share2, UserMinus, Users } from 'lucide-react'

import ConfirmActionModal from '../ui/ConfirmActionModal'
import { useAuth } from '../../context/useAuth'
import { cancelPendingInvites, fetchPendingInvite } from '../../services/budgetSharingService'
import { useBudgetSpace } from '../../context/useBudgetSpace'
import {
  buildInviteUrl,
  displayName,
  inviteErrorMessage,
  splitShares,
  type BudgetShare,
} from '../../lib/budgetSharing'

type PendingRemoval = { share: BudgetShare; asOwner: boolean }

/**
 * Réglages — « Budget à deux ».
 *
 * Inviter son ou sa partenaire par un simple lien : une fois accepté, vous
 * tenez le même carnet, chacun avec son compte. Pensé pour les couples et les
 * colocations : c'est la fonction qui fait choisir un concurrent plutôt qu'un
 * autre, alors elle doit tenir en deux gestes (créer le lien, l'envoyer).
 */
export default function BudgetSharingCard() {
  const { user } = useAuth()
  const {
    shares,
    isSharingAvailable,
    activeOwnerId,
    switchTo,
    createInvite,
    removeShare,
  } = useBudgetSpace()

  const [inviteUrl, setInviteUrl] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const [pendingRemoval, setPendingRemoval] = useState<PendingRemoval | null>(
    null,
  )

  // Un lien déjà créé reste valable : on le remontre, pour le renvoyer ou l'annuler.
  const userId = user?.id
  useEffect(() => {
    if (!userId || !isSharingAvailable) return
    let isCurrent = true
    fetchPendingInvite()
      .then((code) => {
        if (isCurrent && code) setInviteUrl(buildInviteUrl(window.location.origin, code))
      })
      .catch(() => {
        // Sans réseau : la carte propose simplement un nouveau lien.
      })
    return () => {
      isCurrent = false
    }
  }, [userId, isSharingAvailable])

  if (!user) return null

  const { members, joined } = splitShares(user.id, shares)

  async function handleCreateInvite() {
    setIsCreating(true)
    setError('')
    setCopied(false)
    try {
      const code = await createInvite()
      setInviteUrl(buildInviteUrl(window.location.origin, code))
    } catch (err) {
      setError(inviteErrorMessage(err instanceof Error ? err.message : ''))
    } finally {
      setIsCreating(false)
    }
  }

  async function handleCancelInvite() {
    setIsCreating(true)
    setError('')
    try {
      await cancelPendingInvites(user!.id)
      setInviteUrl('')
      setCopied(false)
    } catch {
      setError('Le lien n’a pas pu être annulé, il reste valable. Réessayez dans un instant.')
    } finally {
      setIsCreating(false)
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setCopied(true)
    } catch {
      setError('Copie impossible : sélectionnez le lien et copiez-le à la main.')
    }
  }

  async function handleShare() {
    try {
      await navigator.share({
        title: 'Rejoignez mon carnet de budget',
        text: 'Je vous invite à tenir notre budget ensemble sur Carnet de budget :',
        url: inviteUrl,
      })
    } catch {
      // Partage annulé : rien à faire.
    }
  }

  async function confirmRemoval() {
    if (!pendingRemoval) return
    const { share, asOwner } = pendingRemoval
    setPendingRemoval(null)
    setError('')
    try {
      await removeShare(share.ownerId, share.memberId)
      if (!asOwner && activeOwnerId === share.ownerId) switchTo(user!.id)
    } catch (err) {
      setError(
        `Impossible de retirer ce partage : ${err instanceof Error ? err.message : 'erreur inconnue'}.`,
      )
    }
  }

  const canShare = typeof navigator !== 'undefined' && 'share' in navigator

  return (
    <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
          <Users className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg text-slate-950">
            Budget à deux
          </h2>
          <p className="text-sm text-slate-500">
            Tenez le même carnet avec votre partenaire, chacun avec son compte.
          </p>
        </div>
      </div>

      {!isSharingAvailable ? (
        <p className="mt-5 rounded-2xl bg-stone-50 px-4 py-3 text-sm text-slate-600">
          Le partage arrive très bientôt sur votre carnet. Revenez dans quelques
          instants.
        </p>
      ) : (
        <div className="mt-5 space-y-5">
          {/* Inviter */}
          <div className="rounded-2xl bg-stone-50 p-4">
            <p className="text-sm text-slate-600">
              Créez un lien et envoyez-le à la personne de votre choix. Il est
              valable 7 jours et ne sert qu’une fois. Elle verra et pourra
              modifier tout votre carnet&nbsp;: comptes, dépenses, budgets,
              objectifs.
            </p>

            {inviteUrl ? (
              <div className="mt-3 space-y-2">
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-3 py-2">
                  <Link2 className="h-4 w-4 shrink-0 text-emerald-700" />
                  <input
                    readOnly
                    value={inviteUrl}
                    onFocus={(event) => event.currentTarget.select()}
                    aria-label="Lien d’invitation"
                    className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-slate-700 outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-800"
                  >
                    {copied ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    {copied ? 'Lien copié' : 'Copier le lien'}
                  </button>
                  {canShare ? (
                    <button
                      type="button"
                      onClick={handleShare}
                      className="pop-btn pop-btn-secondary"
                    >
                      <Share2 className="h-4 w-4" />
                      Envoyer…
                    </button>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={handleCancelInvite}
                  disabled={isCreating}
                  className="rounded-xl px-3 py-2 text-sm font-bold text-rose-700 transition hover:bg-rose-50 disabled:opacity-60"
                >
                  Annuler ce lien
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleCreateInvite}
                disabled={isCreating}
                className="mt-3 inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-800 disabled:opacity-60"
              >
                <Link2 className="h-4 w-4" />
                {isCreating ? 'Création du lien…' : 'Créer un lien d’invitation'}
              </button>
            )}
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"
            >
              {error}
            </p>
          ) : null}

          {/* Personnes qui partagent mon carnet */}
          {members.length > 0 ? (
            <div>
              <h3 className="text-[0.65rem] uppercase tracking-wide text-slate-500">
                Partagé avec
              </h3>
              <ul className="mt-2 space-y-2">
                {members.map((share) => (
                  <li
                    key={share.memberId}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200 px-4 py-3"
                  >
                    <span className="min-w-0 truncate text-sm font-bold text-slate-900">
                      {share.memberEmail ?? displayName(null)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingRemoval({ share, asOwner: true })}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-rose-700 transition hover:bg-rose-50"
                    >
                      <UserMinus className="h-4 w-4" />
                      Retirer
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {/* Carnets que j'ai rejoints */}
          {joined.length > 0 ? (
            <div>
              <h3 className="text-[0.65rem] uppercase tracking-wide text-slate-500">
                Carnets rejoints
              </h3>
              <ul className="mt-2 space-y-2">
                {joined.map((share) => {
                  const isOpen = activeOwnerId === share.ownerId
                  return (
                    <li
                      key={share.ownerId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200 px-4 py-3"
                    >
                      <span className="min-w-0 truncate text-sm font-bold text-slate-900">
                        Carnet de {displayName(share.ownerEmail)}
                      </span>
                      <span className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            switchTo(isOpen ? user.id : share.ownerId)
                          }
                          className="rounded-xl px-3 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-50"
                        >
                          {isOpen ? 'Revenir au mien' : 'Ouvrir'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingRemoval({ share, asOwner: false })
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-rose-700 transition hover:bg-rose-50"
                        >
                          <LogOut className="h-4 w-4" />
                          Quitter
                        </button>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </div>
          ) : null}
        </div>
      )}

      {pendingRemoval ? (
        <ConfirmActionModal
          eyebrow="Budget à deux"
          title={
            pendingRemoval.asOwner
              ? `Retirer ${pendingRemoval.share.memberEmail ?? 'cette personne'} ?`
              : `Quitter le carnet de ${displayName(pendingRemoval.share.ownerEmail)} ?`
          }
          description={
            pendingRemoval.asOwner
              ? 'Cette personne n’aura plus accès à votre carnet. Les opérations qu’elle a saisies restent dans votre carnet.'
              : 'Vous n’aurez plus accès à ce carnet. Ses données restent intactes chez son propriétaire, et vous retrouvez votre propre carnet.'
          }
          confirmLabel={pendingRemoval.asOwner ? 'Retirer' : 'Quitter'}
          variant="danger"
          onCancel={() => setPendingRemoval(null)}
          onConfirm={confirmRemoval}
        />
      ) : null}
    </section>
  )
}
