# Instructions de travail — Carnet de budget 🪙

Ce fichier est lu automatiquement au début de chaque session. Il contient les
règles à respecter dans ce dépôt.

Contexte de l'écosystème : voir **`ARCHITECTURE.md`** dans le dépôt
[vitrine-carnet](https://github.com/Lacharrogne/vitrine-carnet) (socle Supabase
partagé, SSO, modèle d'abonnement, garde-fous communs).

---

## ⚠️ Règle n°1 — tenir la main courante

**Tout changement doit être consigné dans `CHANGELOG.md`, dans le même commit
que le changement lui-même.** Jamais après coup, jamais « plus tard ».

Cette main courante est la mémoire du projet : une session future (assistant ou
humain) n'aura pas le contexte de celle qui a fait le changement. Le message de
commit dit *ce qui* a changé ; le CHANGELOG dit *pourquoi*, et ce que ça
implique.

Format d'une entrée — ajouter en **haut** du fichier, sous la date du jour :

```markdown
## AAAA-MM-JJ

### Titre court de la modification (#numéro de PR)

- **Ce qui change** : la modification, en une ou deux phrases concrètes.
- **Pourquoi** : le problème constaté, ou la demande à l'origine.
- **À savoir** : conséquence, limite connue, ou piège à éviter ensuite.
  *(ligne facultative, mais précieuse)*
```

Règles d'écriture : en français, du point de vue de l'utilisateur quand c'est
possible, et **sans jamais mentionner un nom de modèle d'IA**.

---

## Garde-fous de ce dépôt

À respecter pour ne pas rouvrir des bugs déjà corrigés :

- **Textes sans « effet IA »** : phrases concrètes qui disent ce que fait
  l'appli. Pas de tiret long « — » dans les textes (virgule, deux-points,
  point ou parenthèses ; « — » reste admis seul pour une case vide). Pas de
  formules creuses (« en toute sérénité », « sans prise de tête », « en un
  clic », « la puissance de… sans la complexité », « enfin », « le même
  soin », « pensé pour… pas pour… », « transformer votre… »). Pas d'emoji
  ✨ ni d'icône `Sparkles` pour décorer un titre ou un bouton.
- **Aucun dialogue natif.** Zéro `window.confirm` / `prompt` / `alert` :
  utiliser `ConfirmActionModal` (`src/components/ui/ConfirmActionModal.tsx`).
- **Grilles mobiles** : toujours des colonnes définies (`grid-cols-1`…), jamais
  un `grid` nu — sinon débordement horizontal et dézoom automatique sur mobile.
- **Stockage** : upsert + nettoyage ciblé, **jamais** « tout supprimer puis
  réinsérer » (ce motif a déjà causé des pertes de données).
- **Pas de colonne écrite sans migration** : un champ envoyé à Supabase doit
  exister en base.
- **PWA** : `beforeinstallprompt` se capte au chargement du module
  (`src/lib/installPrompt.ts`), jamais dans un `useEffect`.
- **Brouillons de formulaires** : hook `useFormDraft` (`localStorage`, 12 h),
  mini-formulaires compris.
- **Chiffres d'argent** : toute logique de calcul doit rester testable et pure.
- **Identité « Pop autocollant »** : couleurs, polices et ombres passent par
  les jetons de `src/index.css`. Sur fond Pomme, texte encre ; texte vert sur
  fond clair = `emerald-700`. Pas de dégradé ni de halo flou. Chloé :
  `public/chloe-buste.svg` (buste) et `public/favicon.svg` / `logo.png`.
- **Prix** : la seule source de vérité est `src/config.ts` du dépôt
  **vitrine-carnet**. Ne jamais réintroduire de config de prix ici.

---

## Carte du code

- **Point d'entrée** : `src/main.tsx` (fournisseurs, de l'extérieur vers
  l'intérieur : Auth → Démo → `AuthGate` → `TrialGate` → `BudgetSpace` →
  `Budget` → Mois → Titulaire → Visite guidée), routes dans `src/App.tsx`
  (pages chargées à la demande).
- **Données** : `src/context/BudgetContext.tsx` tient tout l'état du carnet
  (comptes, transactions, budgets, récurrents, objectifs, dettes,
  investissements) et appelle les services `src/services/*SupabaseService.ts`.
  Lecture côté composants : `useBudgetData()`.
- **Actions du carnet** : `BudgetContext.tsx` garde les comptes, les mouvements, l'envoi différé et le chargement. Budgets du mois, récurrents, objectifs, dettes et placements sont dans `src/context/budget/*Actions.ts` ; ce que le contexte leur prête est décrit dans `budgetActionTools.ts`.
- **Conditions acceptées** : toute création de compte joint `acceptedTerms()` (`src/lib/terms.ts`, identique dans les 4 dépôts), derrière la case `components/ui/TermsCheckbox.tsx` (identique dans les 3 carnets). Sans elle, la base refuse le compte (migration 0039).
- **Page ouverte sans compte** : l'adresse est gardée par `AuthGate`, et `AuthPage` dit pourquoi avec `src/lib/accountReasons.ts` (testé : toute page d'`App.tsx` doit y être).
- **Mipops** (Flambe, Radis, Ticket) : toujours par `src/components/Mipop.tsx`, fichiers et dimensions dans `src/data/mipops.json`, dessins dans `public/mipops/` (ne jamais les modifier). Un seul par écran, seulement sur un écran vide ou pour aider. Jamais près d'un dépassement, d'un découvert, d'une dette ou d'un paiement, et jamais à la place de Chloé. `Mipop.tsx` et `src/lib/mipops.ts` sont identiques dans les 4 dépôts.
- **Webhook de paiement** : uniquement dans le dépôt vitrine-carnet. Ne pas en remettre une copie ici.
- **Enregistrer depuis un formulaire** : les fonctions d'ajout et de modification de `BudgetContext` rendent `''` ou le message d'échec ; `src/hooks/useSaving.ts` garde le formulaire ouvert et bloque le double envoi. Soldes : toujours via `latestAccounts` / `applyBalanceUpdates`, jamais `accounts` directement (imports en série). Les fonctions `save…Updates` relisent le montant en base avant de calculer (budget à deux, deux appareils) : ne pas repartir de l'état affiché. Montants tapés : `parseAmount` de `src/lib/amounts.ts`, au centime.
- **Chargement du carnet** : `App.tsx` attend `isBudgetLoading` avant d'afficher une page, et montre « Réessayer » si `hasLoadFailed`. Ne jamais remettre `isBudgetLoading` à vrai pendant une relecture : la page serait démontée avec la saisie en cours.
- **Écrire un mouvement** : `src/lib/movementSaver.ts` (testé) appelle la fonction SQL `save_movement` (migration 0031), qui change la ligne, les soldes, la dette ou l'épargne ensemble. Dettes et objectifs passent par `createLinkedMovement`. Elle rend `null` si la migration manque : l'ancien chemin prend le relais. Ses règles doivent rester celles de `transactionEffects.ts`.
- **Sans réseau** : `src/lib/movementOutbox.ts` (testé) garde les nouveaux mouvements et les envoie sans jamais compter un solde deux fois : l'étape est notée sur l'appareil **avant** chaque écriture. Tout nouveau mouvement non lié à une dette ou une épargne passe par lui (`addMovement`). `src/lib/budgetCopy.ts` : dernière copie du carnet, **pour l'affichage seul** ; tant que `isCopy` est vrai, les autres modifications sont bloquées. Ne jamais mettre de table en `copies` dans `supabaseClient.ts` : un solde périmé serait réécrit en base. Soldes : écrire par `changeAccountBalance(id, de, à)`.
- **Réseau et session** : `src/lib/offlineAccess.ts` (testé) et `networkState.ts`, identiques dans les recettes. Une session vide ne veut pas dire déconnecté (`readStoredSession()`). Pages préparées par `src/lib/offlineReady.ts`, bandeau `components/layout/OfflineNotice.tsx`.
- **Charges fixes à confirmer** : règles pures dans `src/lib/recurringDue.ts` (testé), carte `components/recurring/DuePayments.tsx` (accueil, Abonnements), écriture par `confirmRecurringPayment` / `skipRecurringPayment`. Une échéance est réglée par `settledUntil` ou par le mouvement portant `movementIdFor(charge, mois)`. Une échéance antérieure à `createdAt` n'existe pas. « Prochains mouvements » du calendrier : `getUpcoming` (`src/lib/upcoming.ts`, testé). Toute prévision passe par `getExpectedThisMonth`, tout affichage daté par `isHandledIn`, sinon la charge compte deux fois.
- **Fréquence d'une charge fixe** : `src/lib/recurringFrequency.ts` (testé, migration 0041). `amount` est toujours le montant d'un prélèvement ; un total par mois passe par `sumMonthlyShares`, un total par an par `sumYearlyCosts`, jamais par une addition de `amount`. `dueDateIn` rend `null` les mois sans prélèvement. Saisie de la date : `readTiming` (`src/lib/recurringForm.ts`), qui garde le jour d'origine (29 février). Même règle en base : `recurring_falls_on`. Rappels à 30 et 7 jours : `isEarlyReminderDay` (`budgetReminders.ts`).
- **Curseurs et choix au toucher** : `src/components/ui/AmountSlider.tsx` (montants, sur `PopSlider`), `ChoicePills.tsx` (catégories, comptes), calculs dans `src/lib/amounts.ts` et `sliderValues.ts`, habitudes et moyennes dans `src/lib/spendingHabits.ts` (testés). `PopSlider` est le même que dans les recettes, aux couleurs près.
- **Où en est un budget** : `getBudgetProgress` (`src/lib/budgetProgress.ts`, testé) pour une carte comme pour un total. Afficher `label`, pas `percentage` : à 0 € de limite, aucun pourcentage n'a de sens.
- **Filtres des mouvements** : `src/lib/movementFilter.ts` (testé), commun à la page Transactions, à la recherche générale et aux liens des budgets (`categoryMonthLink`). Les filtres vivent dans l'adresse ; ne jamais chercher un texte avec `includes`.
- **Revenus et dépenses** : tout total passe par `sumIncome`, `sumSpent` ou `spentByCategory` de `src/lib/spending.ts` (testé), jamais par un filtre sur `type` : un remboursement est un `income` dans une catégorie de dépense et se déduit de celle-ci. Une sortie en Épargne ou Investissements n'est jamais une dépense : `isSetAside`, `sumSetAside`, affichée par `components/ui/SetAsideLine.tsx`. Budget d'une catégorie : `sumForBudget` ; total des budgets : `getBudgetTotals` (sans l'épargne) ; taux : `getSavingsRate` ; nom d'un mouvement : `movementLabel` (remboursement : `isExpenseRefund`). Tests : `setAside.test.ts`. Même règle dans le Hub (`src/lib/spendingCategories.ts` de vitrine-carnet).
- **Prévision de fin de mois** : `src/lib/endOfMonth.ts` (testé), seuils en haut du fichier. `tone` (argent restant, sans l'épargne) et `flow` (revenus et dépenses) restent deux réponses séparées : un mois sans revenu noté n'est pas une fin de mois « juste ».
- **Catégories proposées** : `categoriesFor` (`src/lib/movementCategories.ts`, testé) selon le type du mouvement ; `keep` garde celle d'un mouvement déjà enregistré.
- **Mois affiché** : `useSelectedMonth` (bornes dans `src/lib/monthView.ts`, testé). Seule la page Budgets passe `canPrepare` et voit le mois suivant. Reprendre des budgets : `copyMonthlyBudgets`, qui n'ajoute que ce qui manque en base.
- **Ticket réparti** : `src/lib/splitMovement.ts` (testé), champs dans `components/transactions/SplitFields.tsx`. Le nom des parties (`partTitle`) sert à les reconnaître à l'import (`findKnownRows`).
- **Import de relevé** : lecture, encodage, colonnes et lignes déjà notées dans `src/lib/csvImport.ts` (testé).
- **Mot « fonds »** : à l'écran, un `sinkingFund` s'appelle « dépense à prévoir », et leur liste « Grosses dépenses à prévoir ».
- **Argent d'un objectif ou d'un fonds** : `src/lib/savings.ts` (testé) dit d'où il vient (`getSavingSources`) et quels mouvements le rendent (`buildRelease`). Supprimer ou « Utiliser cet argent » passe toujours par `releaseSavings` (fonction SQL `release_savings`, migration 0038), jamais par une suppression directe : l'argent disparaîtrait du patrimoine. L'argent « déjà mis de côté » tapé à la main n'est jamais rendu. `savingRef` relie la mise de côté et son retour une fois l'épargne supprimée.
- **Durée d'une dette** : `getDebtSchedule` (`src/lib/debtSchedule.ts`, testé) compte les intérêts chaque mois ; `months` est `null` quand la mensualité ne les couvre pas. Ne jamais diviser le reste par la mensualité. Montant placé dans un champ : `amountText` (`src/lib/amounts.ts`).
- **Jamais sous zéro** : épargne et espèces, règle dans `src/lib/accountFloor.ts` (testé), appliquée par le contexte à chaque écriture de solde et par un déclencheur en base. Un compte courant passe à découvert ; une mise de côté le demande d'abord.
- **Patrimoine** : `getNetWorth` de `src/lib/netWorth.ts` (testé), avec `getSetAside` (argent sorti d'un compte pour un objectif ou un fonds), jamais un calcul propre à une page.
- **Comparer avec la banque** : `src/lib/balanceCheck.ts` (testé) calcule l'écart et les pistes, fenêtre `components/accounts/BalanceCheckModal.tsx`. Corriger un solde passe par `updateAccountBalance(id, de, à)`, qui refuse si la base a changé : ne pas remettre de solde modifiable directement sur une carte.
- **Comptes clôturés** : `src/lib/closedAccounts.ts` (testé). Tout choix de compte dans un formulaire passe par `openAccounts(accounts, idsÀGarder)` ; les noms, les totaux et l'historique gardent la liste complète. Supprimer un compte efface ses mouvements en base : toujours passer par `deleteAccount`, qui vérifie d'abord.
- **Compte proposé dans un formulaire** : toujours `chooseAccounts` (`src/lib/accountChoice.ts`, testé), jamais `accounts[0]`, qui est le dernier compte créé. Nouvelle opération : l’ajouter à `AccountUse`. Une liste de comptes passe par `AccountPills` ou `sortAccounts` (comptes courants d’abord). Un formulaire fermé garde `accountId` vide : `normalizeFormValues` le remplit à l’affichage, avec l’historique du moment.
- **Listes longues** : Supabase rend au plus 1 000 lignes par lecture, sans prévenir. Toute liste qui grandit avec le temps se lit avec `readAllRows` (`src/lib/readAllRows.ts`, testé, identique dans les 3 carnets), triée sur une colonne unique en dernier.
- **Quel carnet est ouvert** : `src/context/BudgetSpaceContext.tsx`
  (`activeOwnerId`, Budget à deux). Les services reçoivent **toujours**
  `budgetOwnerId`, jamais `user.id` — sauf pour ce qui est personnel
  (abonnement, séances de sport, avis).
- **Logique pure et testée** : `src/lib/*` (enveloppes, partage, préremplissage,
  coût par séance, filtres titulaire, import CSV…) et `src/services/*Service.ts`
  sans Supabase (statistiques, export, catégorisation). Les tests sont à côté
  (`*.test.ts`).
- **Graphiques** : SVG maison dans `src/components/charts/` (couleurs dans `chartColors.ts`, largeur réelle via `useElementWidth`, bulle `ChartTooltip`), données calculées dans `src/lib/chartData.ts` (testé).
- **Morceaux de pages** : formulaires, cartes et fonctions propres à une page dans `src/components/<domaine>/` (`goals`, `transactions`, `dashboard`, `debts`, `recurring`, `accounts`, `stats`, `budgets`, `calendar`, `investments`, `net-worth`) ; la page ne garde que l'assemblage et l'état. Calculs déclenchés par une transaction : `src/lib/transactionEffects.ts`.
- **Mode démo** : `src/data/budgetDemoData.ts`, en mémoire seulement.
- **Passerelles** : lit `workouts` (sport) en lecture seule ; reçoit
  `?action=new&…` depuis les recettes. Ne jamais écrire dans les tables d'un
  autre carnet.
- **Retour dans l'appli** : `src/lib/onReturn.ts` relit le compte après 30 s d'absence, sans toucher à une saisie en cours. Code identique dans les 3 carnets.
- **Rappels du jour** : `src/lib/reminders.ts` (réglage, une fois par jour) + `src/components/playful/DailyReminder.tsx`, alimentés par `src/lib/budgetReminders.ts` sur la page d'accueil. Rappel affiché dans l'app.
- **Notifications** : `src/lib/push.ts` (testé), `components/playful/PushCard.tsx` et `public/push-sw.js`, identiques dans les 3 carnets. Le choix reste sur l'appareil ; ce qui est envoyé est décidé par la base (`push_messages_due`, migration 0033) et envoyé par la fonction `send-push` (dépôt vitrine-carnet). Toute déconnexion passe d'abord par `pausePush`. Jamais de montant dans une notification.
- **Style commun** : `src/pop.css` (`pop-hero`, `pop-title`, `pop-eyebrow`, `pop-card`, `pop-tile`, `pop-stat`, `pop-mini`, `pop-btn*`, `pop-field`, `pop-choice`, `pop-menu*`, `pop-tabbar`), couleurs du carnet dans `--brand*` (`src/index.css`). Utiliser ces classes avant d'écrire un nouveau style de carte, de bouton ou de champ. Composants : `ui/StatCard.tsx`, `ui/PopDropdown.tsx`, `ui/NavDrawer.tsx`, barre d'onglets `BottomNav.tsx`. `pop.css` et les trois composants `ui/` sont identiques dans les 3 carnets : une modification se reporte partout.
- **Titre de l'onglet** : une page ne touche jamais `document.title`. Son titre s'ajoute à `src/lib/pageTitles.ts`, le nom de ce qu'elle montre passe par `useTitleName` (`src/lib/pageTitle.ts`, testé, identique dans les 3 carnets). Jamais de montant, de pseudo ni de donnée personnelle. Toute nouvelle page s'ajoute aussi à `e2e/titres.spec.ts`.
- **Nouvelle page** : l'ajouter à `App.tsx` **et** à `vercel.json`, sinon elle répond 404 au rechargement (`src/lib/siteRoutes.test.ts` le vérifie). Adresse inconnue : `public/404.html` (même modèle dans les 4 dépôts, aux couleurs près), et `NotFoundPage.tsx` dans l'appli.
- **Erreurs signalées** : `src/lib/errorReporting.ts` envoie les plantages et les `console.error` à la console d'administration ; `isExpected` (`errorThrottle.ts`, testé, identique dans les 4 dépôts) écarte les situations normales. Page absente après une mise en ligne : `src/lib/chunkReload.ts`, appelé par `ErrorBoundary`. Dans `vercel.json`, ne pas renvoyer `/assets/` vers `index.html`.
- **Animations ludiques** : `src/lib/playful.ts` (`data-burst`, `burstAtCenter`, `celebrate`, réglage local) et `src/components/playful/` (`ChloeBust`, `ChloePeek`, `PlayfulToggle`, `CelebrationHost` monté dans `main.tsx`). Code identique dans les 4 dépôts : une modification se reporte partout.
- **Fenêtres** : focus gardé puis rendu et Échap par `src/hooks/useDialogA11y.ts`, à poser sur le panneau, ou par `src/components/ui/DialogShell.tsx` qui ajoute le nom lu (les deux identiques dans les 3 carnets). Ne jamais écrire un `role="dialog"` bloquant à la main ; l'élément le moins risqué porte `data-dialog-focus`. Test clavier : `expectKeyboardDialog` (`e2e/fakeAccount.ts`).
- **Gestes importants** : `e2e/mouvements.spec.ts` rejoue dans un navigateur ce qui ne doit jamais casser (`npm run e2e`, contrôle « Gestes importants » sur GitHub, captures jointes en cas d'échec). `e2e/fakeAccount.ts` (fausse base en mémoire, coupure du réseau), `e2e/vite.preview.ts`, `playwright.config.ts` et `tsconfig.e2e.json` sont identiques dans les 3 carnets. Un geste corrigé après un bug mérite son test ici ; vérifier qu'il échoue quand on casse le code.

## Méthode de travail

1. Développer sur une branche, jamais directement sur `main`.
2. **Vérifier que ça compile** avant de proposer quoi que ce soit :
   ```bash
   VITE_SUPABASE_URL="https://demo.supabase.co" VITE_SUPABASE_ANON_KEY="demo" npm run build
   ```
   Puis rejouer les gestes importants : `npx playwright install chromium` (une fois), `npm run e2e`.
3. Mettre à jour `CHANGELOG.md` **dans le même commit**.
4. Ouvrir une PR, puis **vérifier chaque merge un par un** (ne pas supposer
   qu'un lot de PR est passé — cette erreur a déjà été commise).

## État connu

Les problèmes identifiés et non encore corrigés sont suivis dans les **issues
GitHub** de ce dépôt, et récapitulés dans le tableau de bord
[vitrine-carnet#10](https://github.com/Lacharrogne/vitrine-carnet/issues/10).
Consulter les issues ouvertes avant de proposer des améliorations : le socle
(SSO, paiement, entitlement) est **déjà construit et fonctionne**.
