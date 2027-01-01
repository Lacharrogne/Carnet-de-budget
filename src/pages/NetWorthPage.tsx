import { Link } from 'react-router'
import {
  AlertTriangle,
  Banknote,
  BarChart3,
  Coins,
  CreditCard,
  Landmark,
  ShieldCheck,
  Target,
  TrendingUp,
  WalletCards,
} from 'lucide-react'
import { isClosed } from '../lib/closedAccounts'
import { useBudgetData } from '../context/useBudgetData'
import { getNetWorth, getSetAside } from '../lib/netWorth'
import { useHolderFilter } from '../context/useHolderFilter'
import { filterAccountsByHolder } from '../lib/holderFilter'
import { formatCurrency } from '../utils/formatCurrency'
import StatCard from '../components/ui/StatCard'
import { getInvestmentReturn } from '../components/investments/investmentsHelpers'
import { EmptyNetWorthGuide } from '../components/net-worth/EmptyNetWorthGuide'
import { SectionHeader } from '../components/ui/SectionHeader'
import { CompositionBar } from '../components/net-worth/CompositionBar'
import { AccountLine } from '../components/net-worth/AccountLine'
import { InvestmentLine } from '../components/net-worth/InvestmentLine'

export default function NetWorthPage() {
  const {
    accounts: allAccounts,
    transactions,
    debts,
    investments,
    savingGoals,
    sinkingFunds,
  } = useBudgetData()

  const { selectedHolder } = useHolderFilter()

  // Filtre « par personne » sur les comptes (placements et dettes ne sont pas
  // rattachés à un titulaire : ils restent globaux dans le patrimoine).
  const accounts = filterAccountsByHolder(allAccounts, selectedHolder)

  const liquidAccounts = accounts.filter((account) => {
    return account.type !== 'investment'
  })

  const worth = getNetWorth(
    accounts,
    investments,
    debts,
    getSetAside(accounts, transactions, savingGoals, sinkingFunds),
  )
  const totalLiquidAssets = worth.liquid
  const totalInvestments = worth.investments

  const totalInvestedAmount = investments.reduce((total, investment) => {
    return total + investment.investedAmount
  }, 0)

  const investmentGain = investments.length > 0 ? totalInvestments - totalInvestedAmount : 0

  const investmentReturn =
    totalInvestedAmount > 0
      ? Math.round((investmentGain / totalInvestedAmount) * 100)
      : 0

  const totalDebts = worth.debts
  const totalAssets = worth.assets
  const netWorth = worth.net

  const reservedInGoals = savingGoals.reduce((total, goal) => {
    return total + goal.currentAmount
  }, 0)

  const reservedInFunds = sinkingFunds.reduce((total, fund) => {
    return total + fund.currentAmount
  }, 0)

  const totalReserved = reservedInGoals + reservedInFunds
  // Ce qui est déjà sorti des comptes n'est pas à retirer une seconde fois.
  const availableLiquidAfterReserved = totalLiquidAssets - (totalReserved - worth.setAside)

  const debtWeight =
    totalAssets > 0 ? Math.round((totalDebts / totalAssets) * 100) : 0

  const liquidWeight =
    totalAssets > 0 ? Math.round((totalLiquidAssets / totalAssets) * 100) : 0

  const investmentWeight =
    totalAssets > 0 ? Math.round((totalInvestments / totalAssets) * 100) : 0

  const biggestDebt = [...debts].sort((firstDebt, secondDebt) => {
    return secondDebt.remainingAmount - firstDebt.remainingAmount
  })[0]

  const bestInvestment = [...investments].sort((first, second) => {
    return getInvestmentReturn(second) - getInvestmentReturn(first)
  })[0]

  const hasAnyData =
    allAccounts.length > 0 ||
    investments.length > 0 ||
    debts.length > 0 ||
    savingGoals.length > 0 ||
    sinkingFunds.length > 0

  return (
    <div className="space-y-6">
      <section className="animate-rise overflow-hidden bg-indigo-100 rounded-3xl shadow-md">
        <div className="relative p-6 md:p-8">
          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="pop-eyebrow">
                Patrimoine net
              </p>

              <h1 className="pop-title mt-2">
                Voyez ce que vous possédez vraiment
              </h1>

              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
                Le patrimoine net additionne vos comptes liquides,
                l’argent mis de côté dans vos objectifs et vos investissements, puis retire les dettes restantes. Un compte de
                type investissement n’est pas recompté si vous détaillez déjà
                vos placements.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Link
                to="/comptes"
                className="pop-btn pop-btn-secondary"
              >
                Gérer les comptes
              </Link>

              <Link
                to="/investissements"
                className="pop-btn pop-btn-primary"
              >
                Gérer les investissements
              </Link>
            </div>
          </div>
        </div>
      </section>

      {!hasAnyData && <EmptyNetWorthGuide />}

      <section className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        <StatCard
          title="Patrimoine net"
          value={formatCurrency(netWorth)}
          description="Actifs moins dettes"
          icon={<WalletCards className="h-5 w-5" />}
          variant={netWorth >= 0 ? 'emerald' : 'rose'}
        />

        <StatCard
          title="Comptes liquides"
          value={formatCurrency(totalLiquidAssets)}
          description={`${liquidWeight}\u00a0% des actifs`}
          icon={<Landmark className="h-5 w-5" />}
          variant="blue"
        />

        <StatCard
          title="Investissements"
          value={formatCurrency(totalInvestments)}
          description={`${investmentWeight}\u00a0% des actifs`}
          icon={<TrendingUp className="h-5 w-5" />}
          variant="violet"
        />

        <StatCard
          title="Dettes restantes"
          value={formatCurrency(totalDebts)}
          description={`${debtWeight}\u00a0% des actifs`}
          icon={<CreditCard className="h-5 w-5" />}
          variant="rose"
        />
      </section>

      {worth.ignored > 0 && (
        <section className="rounded-3xl border border-amber-100 bg-amber-50 p-5 text-amber-900">
          <div className="flex items-start gap-4">
            <div className="rounded-2xl bg-amber-100 p-3 text-amber-700">
              <AlertTriangle className="h-5 w-5" />
            </div>

            <div>
              <h2 className="">
                Comptes investissement non recomptés
              </h2>

              <p className="mt-2 text-sm leading-6 text-amber-800">
                Vous avez <span className="tabular">{formatCurrency(worth.ignored)}</span> dans
                des comptes de type investissement. Comme la page Investissements
                suit déjà les placements en détail, ces comptes ne sont pas
                ajoutés au patrimoine net pour éviter de compter deux fois la
                même somme.
              </p>
            </div>
          </div>
        </section>
      )}

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          <SectionHeader
            eyebrow="Vue globale"
            title="Composition du patrimoine"
            icon={<ShieldCheck className="h-5 w-5" />}
          />

          {totalAssets > 0 || totalDebts > 0 ? (
            <div className="mt-6 space-y-5">
              <CompositionBar
                label="Comptes liquides"
                value={totalLiquidAssets}
                total={totalAssets}
                colorClass="bg-blue-500"
              />

              {worth.setAside > 0 && (
                <CompositionBar
                  label="Mis de côté (objectifs et dépenses à prévoir)"
                  value={worth.setAside}
                  total={totalAssets}
                  colorClass="bg-emerald-500"
                />
              )}

              <CompositionBar
                label="Investissements"
                value={totalInvestments}
                total={totalAssets}
                colorClass="bg-violet-500"
              />

              <CompositionBar
                label="Dettes"
                value={totalDebts}
                total={totalAssets}
                colorClass="bg-rose-500"
              />

              <div className="rounded-2xl bg-emerald-50 p-5">
                <p className="text-sm font-semibold text-emerald-700">
                  Résultat net
                </p>

                <p
                  className={`tabular mt-2 text-3xl font-black ${
                    netWorth >= 0 ? 'text-emerald-950' : 'text-rose-700'
                  }`}
                >
                  {formatCurrency(netWorth)}
                </p>

                <p className="mt-2 text-sm leading-6 text-emerald-800">
                  C’est votre patrimoine net actuel avec les données
                  enregistrées.
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
              <p className="text-3xl">🧭</p>

              <h3 className="mt-4 text-xl text-slate-950">
                Rien à analyser pour le moment
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Ajoutez un compte, un investissement ou une dette pour générer
                la composition du patrimoine.
              </p>

              <Link
                to="/comptes"
                className="pop-btn pop-btn-primary mt-5"
              >
                Créer un compte
              </Link>
            </div>
          )}
        </div>

        <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          <SectionHeader
            eyebrow="Lecture rapide"
            title="Ce qu’il faut retenir"
            icon={<BarChart3 className="h-5 w-5" />}
          />

          <div className="mt-6 space-y-3">
            <div className="rounded-2xl bg-violet-50 p-5">
              <p className="text-sm font-semibold text-violet-700">
                Performance investissements
              </p>

              <p
                className={`tabular mt-2 text-3xl font-black ${
                  investmentGain >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {investmentGain >= 0 ? '+' : '-'}
                {formatCurrency(Math.abs(investmentGain))}
              </p>

              <p className="mt-2 text-sm text-violet-800">
                Soit {investmentReturn >= 0 ? '+' : ''}
                {investmentReturn}&nbsp;% sur le montant investi.
              </p>
            </div>

            <div className="rounded-2xl bg-blue-50 p-5">
              <p className="text-sm font-semibold text-blue-700">
                Meilleur placement
              </p>

              <p className="mt-2 text-2xl font-black text-blue-950">
                {bestInvestment
                  ? `${bestInvestment.emoji} ${bestInvestment.title}`
                  : 'Aucun'}
              </p>

              <p className="mt-2 text-sm text-blue-800">
                {bestInvestment
                  ? `${getInvestmentReturn(
                      bestInvestment,
                    )}\u00a0% de performance actuelle.`
                  : 'Ajoutez un placement pour obtenir une analyse.'}
              </p>
            </div>

            <div className="rounded-2xl bg-amber-50 p-5">
              <p className="text-sm font-semibold text-amber-700">
                Plus grosse dette
              </p>

              <p className="mt-2 text-xl font-black text-amber-950">
                {biggestDebt
                  ? `${biggestDebt.emoji} ${biggestDebt.title}`
                  : 'Aucune'}
              </p>

              <p className="mt-2 text-sm text-amber-800">
                {biggestDebt
                  ? `${formatCurrency(
                      biggestDebt.remainingAmount,
                    )} encore à rembourser.`
                  : 'Aucune dette enregistrée pour le moment.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_1fr]">
        <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          <SectionHeader
            eyebrow="Comptes"
            title="Argent liquide disponible"
            icon={<Banknote className="h-5 w-5" />}
            action={
              <Link
                to="/comptes"
                className="pop-btn pop-btn-secondary pop-btn-sm hidden md:inline-flex"
              >
                Voir
              </Link>
            }
          />

          <div className="mt-6 space-y-3">
            {liquidAccounts.length > 0 ? (
              liquidAccounts.filter((account) => !isClosed(account) || account.balance !== 0).map((account) => (
                <AccountLine
                  key={account.id}
                  account={account}
                  totalLiquidAssets={totalLiquidAssets}
                />
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
                <p className="text-3xl">🏦</p>

                <h3 className="mt-4 text-xl text-slate-950">
                  Aucun compte liquide
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  Ajoutez un compte courant, épargne ou espèces pour commencer.
                </p>

                <Link
                  to="/comptes"
                  className="pop-btn pop-btn-primary mt-5"
                >
                  Créer un compte
                </Link>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          <SectionHeader
            eyebrow="Investissements"
            title="Placements détaillés"
            icon={<TrendingUp className="h-5 w-5" />}
            action={
              <Link
                to="/investissements"
                className="pop-btn pop-btn-secondary pop-btn-sm hidden md:inline-flex"
              >
                Voir
              </Link>
            }
          />

          <div className="mt-6 space-y-3">
            {investments.length > 0 ? (
              investments.map((investment) => (
                <InvestmentLine
                  key={investment.id}
                  investment={investment}
                  totalInvestments={totalInvestments}
                />
              ))
            ) : (
              <div className="rounded-2xl border border-dashed border-stone-200 bg-stone-50 p-8 text-center">
                <p className="text-3xl">📈</p>

                <h3 className="mt-4 text-xl text-slate-950">
                  Aucun investissement
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  Ajoutez un placement pour compléter votre patrimoine.
                </p>

                <Link
                  to="/investissements?action=new"
                  className="pop-btn pop-btn-primary mt-5"
                >
                  Ajouter un placement
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          <SectionHeader
            eyebrow="Argent réservé"
            title="Objectifs et grosses dépenses"
            icon={<Target className="h-5 w-5" />}
          />

          <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-2xl bg-violet-50 p-5">
              <p className="text-sm font-semibold text-violet-700">
                Objectifs
              </p>

              <p className="tabular mt-2 text-2xl font-black text-violet-950">
                {formatCurrency(reservedInGoals)}
              </p>

              <p className="mt-2 text-sm text-violet-800">
                Argent mis de côté dans les objectifs d’épargne.
              </p>
            </div>

            <div className="rounded-2xl bg-emerald-50 p-5">
              <p className="text-sm font-semibold text-emerald-700">
                Grosses dépenses à prévoir
              </p>

              <p className="tabular mt-2 text-2xl font-black text-emerald-950">
                {formatCurrency(reservedInFunds)}
              </p>

              <p className="mt-2 text-sm text-emerald-800">
                Argent mis de côté pour les payer.
              </p>
            </div>
          </div>

          <p className="mt-5 text-sm leading-6 text-slate-500">
            Après argent réservé, il reste environ{' '}
            <span
              className={`tabular font-black ${
                availableLiquidAfterReserved >= 0
                  ? 'text-slate-950'
                  : 'text-rose-700'
              }`}
            >
              {formatCurrency(availableLiquidAfterReserved)}
            </span>{' '}
            en argent liquide non affecté.
          </p>

          <Link
            to="/objectifs"
            className="pop-btn pop-btn-secondary mt-5"
          >
            Gérer les objectifs
          </Link>
        </div>

        <div className="bg-white rounded-3xl shadow-sm p-5 md:p-6">
          <SectionHeader
            eyebrow="Prochaines actions"
            title="Améliorer votre bilan"
            icon={<Coins className="h-5 w-5" />}
          />

          <p className="mt-5 text-sm leading-6 text-slate-600">
            Votre patrimoine devient plus précis quand vous reliez toutes les
            grandes parties du carnet&nbsp;: comptes, investissements, dettes et
            objectifs.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
            <Link
              to="/comptes"
              className="rounded-2xl bg-blue-50 p-4 text-blue-900 transition hover:-translate-y-0.5 hover:shadow-sm"
            >
              <p className="font-black">Comptes</p>
              <p className="mt-1 text-sm text-blue-800">
                Ajoutez ou ajustez vos soldes.
              </p>
            </Link>

            <Link
              to="/dettes"
              className="rounded-2xl bg-rose-50 p-4 text-rose-900 transition hover:-translate-y-0.5 hover:shadow-sm"
            >
              <p className="font-black">Dettes</p>
              <p className="mt-1 text-sm text-rose-800">
                Suivez ce qu’il reste à rembourser.
              </p>
            </Link>

            <Link
              to="/investissements"
              className="rounded-2xl bg-violet-50 p-4 text-violet-900 transition hover:-translate-y-0.5 hover:shadow-sm"
            >
              <p className="font-black">Investissements</p>
              <p className="mt-1 text-sm text-violet-800">
                Mesurez vos performances.
              </p>
            </Link>

            <Link
              to="/objectifs"
              className="rounded-2xl bg-emerald-50 p-4 text-emerald-900 transition hover:-translate-y-0.5 hover:shadow-sm"
            >
              <p className="font-black">Objectifs</p>
              <p className="mt-1 text-sm text-emerald-800">
                Donnez un rôle à votre épargne.
              </p>
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
