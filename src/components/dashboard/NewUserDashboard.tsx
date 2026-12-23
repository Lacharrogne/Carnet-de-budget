import { Link } from 'react-router'
import { CheckCircle2, Circle, Plus } from 'lucide-react'
import ChloeBust from '../playful/ChloeBust'
import { type SetupStep } from './dashboardHelpers'

export function SetupStepCard({ step }: { step: SetupStep }) {
  const variants = {
    emerald: 'border-slate-900 bg-emerald-100 text-emerald-900 shadow-md',
    blue: 'border-slate-900 bg-blue-100 text-blue-900 shadow-md',
    rose: 'border-slate-900 bg-rose-100 text-rose-900 shadow-md',
    amber: 'border-slate-900 bg-amber-100 text-amber-900 shadow-md',
    violet: 'border-slate-900 bg-violet-100 text-violet-900 shadow-md',
  }

  return (
    <Link
      to={step.href}
      className={`rounded-2xl border p-4 transition hover:-translate-y-0.5 hover:shadow-sm ${variants[step.variant]}`}
    >
      <div className="flex items-start gap-4">
        <div className="rounded-2xl bg-white/70 p-3">{step.icon}</div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {step.isCompleted ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-700" />
            ) : (
              <Circle className="h-5 w-5 opacity-50" />
            )}

            <p className="font-black">{step.title}</p>
          </div>

          <p className="mt-2 text-sm leading-5 opacity-90">
            {step.description}
          </p>

          <p className="mt-3 text-sm font-black">
            {step.isCompleted ? 'Terminé' : step.cta}
          </p>
        </div>
      </div>
    </Link>
  )
}

export function SetupProgressSection({
  steps,
  setupProgress,
}: {
  steps: SetupStep[]
  setupProgress: number
}) {
  const completedSteps = steps.filter((step) => step.isCompleted).length

  return (
    <section className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="pop-eyebrow">
            Démarrage du carnet
          </p>

          <h2 className="mt-1 text-slate-950 text-2xl">
            Configuration à {setupProgress}&nbsp;%
          </h2>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Avancez étape par étape&nbsp;: créez un compte, ajoutez vos mouvements,
            fixez vos budgets puis commencez à prévoir vos projets.
          </p>
        </div>

        <div className="rounded-2xl bg-emerald-50 p-4 text-emerald-900">
          <p className="text-sm font-semibold text-emerald-700">
            Étapes terminées
          </p>

          <p className="mt-1 text-3xl font-black">
            {completedSteps} / {steps.length}
          </p>
        </div>
      </div>

      <div className="mt-6 h-4 overflow-hidden rounded-full bg-stone-100">
        <div
          className="h-full rounded-full bg-emerald-500"
          style={{ width: `${setupProgress}%` }}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {steps.map((step) => (
          <SetupStepCard key={step.title} step={step} />
        ))}
      </div>
    </section>
  )
}

export function NewUserDashboard({ steps }: { steps: SetupStep[] }) {
  return (
    <div className="space-y-6">
      <section className="overflow-hidden bg-emerald-500 rounded-3xl shadow-md">
        <div className="relative p-6 md:p-8">
          {/* Chloé accueille, tirelire sous le bras */}
          <ChloeBust
            emojis={['💚', '🪙', '✨']}
            className="absolute -bottom-2 right-4 hidden h-52 w-auto md:block lg:right-12 lg:h-60"
          />

          <div className="relative max-w-3xl md:pr-48">
            <p className="pop-eyebrow">
              Bienvenue dans Carnet de budget
            </p>

            <h1 className="pop-title mt-3">
              Commencez par votre compte courant
            </h1>

            <p className="mt-4 text-sm font-semibold leading-6 text-slate-900 md:text-base">
              Ajoutez votre premier compte avec son solde actuel. Ensuite,
              l’accueil affichera vos alertes, vos prochaines charges et vos
              dernières transactions.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/comptes"
                className="pop-btn pop-btn-primary"
              >
                <Plus className="h-4 w-4" />
                Créer mon premier compte
              </Link>

              <Link
                to="/budgets"
                className="pop-btn pop-btn-secondary"
              >
                Voir les budgets
              </Link>
            </div>
          </div>
        </div>
      </section>

      <SetupProgressSection steps={steps} setupProgress={0} />
    </div>
  )
}
