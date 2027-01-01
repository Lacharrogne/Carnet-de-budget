# Journal des changements — Carnet de budget 🪙

Main courante du carnet : **ce qui a été fait, quand, et pourquoi**.
Ordre antéchronologique (le plus récent en haut).

> Chaque modification est consignée ici **dans le même commit** que le
> changement. Voir `CLAUDE.md` pour le format et la règle.
>
> Ce journal démarre le 2026-08-23 ; l'historique antérieur est dans `git log`.

---

## 2027-01-01

### « Grosses dépenses à prévoir » remplace « Fonds d'amortissement » (#122)

- **Ce qui change** : dans les objectifs, le patrimoine, l'accueil et les transactions, un fonds s'appelle maintenant « dépense à prévoir », et leur liste « Grosses dépenses à prévoir ».
- **Pourquoi** : « fonds d'amortissement » est un terme comptable que peu de gens comprennent.
- **À savoir** : seul l'affichage change : mêmes données, même table. Les notes des anciens mouvements gardent « fonds », les nouvelles disent « dépense à prévoir ».

### Le nom du carnet reste entier à côté du filtre « Titulaire » (#121)

- **Ce qui change** : de 1024 à 1280 px de large, le filtre perd son icône et le menu se resserre : « Carnet de budget » s'affiche en entier. Entre 430 et 460 px, l'en-tête écrit « Budget » plutôt qu'un nom coupé.
- **Pourquoi** : vers 1040 px, avec le filtre visible, il ne restait que « C… ».
- **À savoir** : un élément ajouté à l'en-tête doit tenir à 1024 px : le test « le nom du carnet n'est jamais coupé » essaie dix largeurs.

### La durée d'une dette compte les intérêts (#121)

- **Ce qui change** : une dette de 400 € à 3,2 %, remboursée 100 € par mois, affiche « 5 mois, dont 2,69 € d'intérêts ». Le formulaire et la fenêtre de remboursement comptent pareil. Si la mensualité ne couvre pas les intérêts, la carte le dit.
- **Pourquoi** : le taux était affiché mais ne servait à rien : la durée était le reste divisé par la mensualité.
- **À savoir** : les intérêts sont comptés chaque mois (taux annuel / 12) sur ce qui reste. C'est une estimation : le montant restant noté ne change pas, et un remboursement se déduit toujours en entier. Sans taux, rien ne change.

### La performance d'un placement garde une décimale (#121)

- **Ce qui change** : un placement passé de 300 € à 270,50 € affiche -9,8 %, sur sa carte comme dans le rendement global et le meilleur placement.
- **Pourquoi** : l'arrondi à l'entier affichait -10 %.

### Les centimes s'écrivent « 45,30 » dans les champs (#121)

- **Ce qui change** : en modifiant une dépense, un placement, un compte, une dette, un objectif, une charge fixe ou un budget, le montant s'affiche « 45,30 » et « 270,50 ». Un montant rond reste « 300 ».
- **Pourquoi** : le champ montrait « 45.3 », avec un point et un seul chiffre, alors que tout le reste de l'appli écrit 45,30 €.
- **À savoir** : un montant placé dans un champ passe par `amountText` (`src/lib/amounts.ts`, testé), jamais par `String(montant)`. Le taux d'une dette prend aussi la virgule.

### Chaque page a son titre d'onglet (#120)

- **Ce qui change** : l'onglet dit « Nom de la page · Carnet de budget », et le nom d'une dette quand on l'ouvre pour la modifier, la rembourser ou la supprimer.
- **Pourquoi** : toutes les pages avaient le même titre : impossible de s'y retrouver dans les onglets ou l'historique.
- **À savoir** : Les titres sont dans `src/lib/pageTitles.ts`, écrits par `src/lib/pageTitle.ts` (identique dans les 3 carnets). Un nom qui contient un montant, une adresse e-mail ou un téléphone est remplacé par le titre général. `e2e/titres.spec.ts` parcourt toutes les pages, retour arrière compris, et échoue si une page de `App.tsx` y manque. Le nom d'une dette qui contient un chiffre n'est pas affiché : il pourrait dire le montant. Sans compte, l'onglet dit « Connexion » ou « Créer un compte ».

### Nouvelle version des conditions envoyée à l'inscription (#119)

- **Ce qui change** : un nouveau compte accepte la version du 1er janvier 2027 (`TERMS_VERSION`).
- **Pourquoi** : la politique de confidentialité cite maintenant la formule de calcul des calories, facultative, du Carnet de sport (vitrine-carnet #82).
- **À savoir** : rien à faire pour les comptes existants. `src/lib/terms.ts` est identique dans les 4 dépôts.

### Charges fixes trimestrielles, semestrielles et annuelles (#118)

- **Ce qui change** : le formulaire propose une fréquence (mensuelle par défaut) et, au-delà du mensuel, demande la prochaine échéance. Le montant réel s'affiche avec son équivalent : « 480,00 € par an, soit 40,00 € par mois ». « Charges /mois » additionne les équivalents, « Coût annuel » les montants réels sur 12 mois. La fin de mois, le calendrier et l'argent à répartir ne prennent le montant que le mois du prélèvement. Une charge non mensuelle est rappelée 30 jours puis 7 jours avant.
- **Pourquoi** : une assurance payée une fois par an devait être notée comme 40 € par mois. La fin de mois était fausse onze mois sur douze, et la douzième échéance surprenait.
- **À savoir** : demande la migration `0041` (vitrine-carnet #81). Sans elle, une charge non mensuelle est refusée avec un message, jamais notée comme mensuelle. Les charges existantes restent mensuelles, au même montant. Un rappel manqué parce que le carnet est resté fermé s'affiche à l'ouverture suivante. Un 29 février tombe le 28 les autres années, puis revient au 29. Dans la fin de mois, le « mois habituel » qui sert de repère compte un douzième d'une charge annuelle. Les abonnements repérés dans les mouvements restent proposés en mensuel.

### Menu du téléphone au clavier, et focus rendu au titre (#117)

- **Ce qui change** : le menu du téléphone garde le focus à l'intérieur et le rend à son bouton. Pour toutes les fenêtres, si le bouton d'origine a disparu (ligne supprimée), le focus va sur le titre de la page au lieu de se perdre.
- **Pourquoi** : les fenêtres du budget ont servi de modèle aux recettes et au sport ; les trois carnets partagent maintenant le même code (`hooks/useDialogA11y.ts`, `components/ui/DialogShell.tsx`, `components/ui/NavDrawer.tsx`).

### Calendrier et journées du mois : à venir, charges créées en cours de mois, remboursements (#116)

- **Ce qui change** : « Prochains mouvements » montre ce qui vient après aujourd'hui, sur 30 jours, quel que soit le mois affiché. Une charge fixe n'apparaît plus avant sa création. Un remboursement a sa propre pastille dans le calendrier et son nom dans les listes. « Plus grosse journée » et les cases de « Vos journées du mois » le déduisent.
- **Pourquoi** : le 31 décembre, la liste « À venir » se remplissait des mouvements du jour et cachait une charge du 1er janvier. Une charge créée ce jour-là s'affichait au 1er décembre. « Plus grosse journée » dépassait le total du mois de 10 €, le montant d'un remboursement.
- **À savoir** : un remboursement se déduit le jour où il arrive, pas le jour de l'achat. Une charge confirmée pour un mois passé reste visible, par son mouvement. `isHandledIn` compare maintenant avec le jour de l'échéance, plus avec la fin du mois.

## 2026-12-31

### Nouvelle version des conditions envoyée à l'inscription (#115)

- **Ce qui change** : l'inscription envoie la version `2026-12-31` au lieu de `2026-12-29`.
- **Pourquoi** : la politique de confidentialité de lescarnets.app a changé ce jour-là (vitrine-carnet #78) : elle cite la date et la version des conditions acceptées.

### Conditions à accepter à l'inscription, et une page réservée dit pourquoi (#114)

- **Ce qui change** : créer un compte demande de cocher « J'accepte les conditions d'utilisation et la politique de confidentialité » ; la version acceptée part avec l'inscription. Un visiteur qui ouvre directement une page (objectifs, budgets, comptes…) voit à quoi elle sert et deux boutons identiques, « Créer mon carnet » et « J'ai déjà un compte ». La page demandée s'ouvre après connexion.
- **Pourquoi** : le formulaire ne mentionnait pas les conditions, contrairement à celui de lescarnets.app, et un lien vers une page réservée menait à la connexion sans explication.
- **À savoir** : la version vit dans `src/lib/terms.ts`, identique dans les 4 dépôts. La base note la date et refuse un compte sans acceptation une fois la migration `0039` (vitrine-carnet) passée. Les comptes créés avant n'ont pas d'acceptation enregistrée. Se déconnecter montre la connexion habituelle, pas cette explication.

### Le compte proposé est le bon : compte courant, jamais le livret créé en dernier (#113)

- **Ce qui change** : dans tous les formulaires où l’on choisit un compte (mouvement, charge ou revenu fixe, remboursement de dette, mise de côté, import de relevé, argent d’un objectif rendu), le compte coché à l’ouverture est le dernier utilisé pour la même opération, sinon le premier compte courant, puis les espèces. Un livret ou un placement n’est jamais coché pour une sortie d’argent, sauf s’il est le seul compte. Un virement part du compte courant vers l’épargne. Les comptes courants sont en tête des listes.
- **Pourquoi** : le carnet prenait le premier compte de la liste, donc le dernier créé. Après l’ajout d’un livret, chaque dépense partait du livret si on ne corrigeait pas.
- **À savoir** : toute la règle est dans `chooseAccounts` (`src/lib/accountChoice.ts`). Si le dernier compte utilisé était un livret, c’est le dernier compte courant ou d’espèces utilisé qui est proposé. Avec un livret et un placement mais aucun compte courant, rien n’est coché pour une dépense : le formulaire demande de choisir. Les charges fixes confirmées ne changent pas le compte proposé pour les dépenses du quotidien. Un mouvement déjà enregistré garde son compte. Aucune donnée ni migration touchée.

### Mettre de l’argent de côté n’est plus compté comme une dépense (#112)

- **Ce qui change** : une sortie rangée en Épargne ou en Investissements, reliée à un objectif ou saisie à la main, compte dans une ligne « Mis de côté » (« dont X € investis »), jamais dans « Dépenses ». Même résultat sur l’accueil, l’analyse et ses graphiques, les transactions, le calendrier, la fin de mois, la note de santé financière, les conseils et les relevés CSV et PDF. Le taux d’épargne vaut (revenus - dépenses réelles) / revenus partout. Sans revenu noté, l’analyse invite à les ajouter au lieu d’écrire « Vous avez dépensé plus que vos revenus ».
- **Pourquoi** : avec 2 000 € de revenus, 35,30 € de courses et 500 € mis de côté, le carnet affichait 535,30 € de dépenses et 73 % d’épargne au lieu de 98 %. Mettre de côté faisait baisser la note.
- **À savoir** : le budget Épargne suit toujours les versements, mais il a sa propre lecture (« Mis de côté », « Reste à verser ») : il n’entre plus dans le « Dépensé » de la page Budgets et ne déclenche plus d’alerte. L’argent repris d’un objectif se déduit de « Mis de côté ». Rembourser une dette reste une dépense, les intérêts et dividendes restent un revenu, un virement vers un livret reste neutre et n’apparaît pas dans cette ligne. Une charge fixe d’épargne baisse le solde prévu en fin de mois sans être une dépense. Les totaux des mois passés changent à l’écran, aucune donnée n’est modifiée. Filtre « Mis de côté » ajouté à la page Transactions.

### L'argent d'un objectif ne disparaît plus, et un livret ne passe plus sous zéro (#111)

- **Ce qui change** : supprimer un objectif ou un fonds qui contient de l'argent
  venu d'un compte demande quoi en faire : le remettre sur le compte d'origine
  (choix de départ), sur un autre compte, ou noter qu'il a été dépensé. Un
  mouvement « Retour d'épargne » relié est noté, et le patrimoine ne change pas.
  Un objectif atteint propose « Utiliser cet argent ». Un compte d'épargne ou
  d'espèces ne peut plus devenir négatif : « Tout compléter » propose au plus ce
  qu'il y a et dit pourquoi. Un compte courant peut passer à découvert, après une
  question. « Mensualités prévues » compte aussi le montant conseillé des
  objectifs datés. Échap, sur une question posée par-dessus une fenêtre, ne ferme
  plus que la question.
- **Pourquoi** : un livret de 300 € acceptait un versement de 500 € et passait à
  -200 €. L'objectif supprimé, les 500 € sortaient du patrimoine alors que le
  message disait que rien ne changeait.
- **À savoir** : **la migration `0038` (vitrine-carnet) doit être exécutée avant
  la mise en ligne**, sans elle la suppression échoue. « Il a été dépensé » note
  un retour et un achat : le patrimoine baisse une seule fois, et la dépense
  tombe dans une vraie catégorie. L'argent tapé à la main (« déjà mis de côté »)
  dort encore sur un compte : il n'est jamais rendu. Après la suppression, la
  mise de côté et son retour ne changent plus de montant et ne s'effacent plus,
  sinon la somme réapparaîtrait ou disparaîtrait. Un retour se déduit des
  dépenses du mois, comme un remboursement. Aucune donnée existante n'est
  modifiée : les sommes perdues avant ce changement restent à traiter.

## 2026-12-29

### Ticket accueille les charges fixes vides (#110)

- **Ce qui change** : quand aucune charge fixe n'est notée, Ticket remplace l'emoji et le titre dit à quoi sert la page : voir le coût des abonnements sur un an.
- **Pourquoi** : suite de l'arrivée des Mipops, sur les écrans vides restants.
- **À savoir** : sans compte, l'écran garde son emoji et propose d'abord d'en créer un.

### Ticket et Radis accueillent les écrans vides (#109)

- **Ce qui change** : un Mipop remplace l'emoji ou l'icône quand il n'y a encore aucun mouvement (Transactions), aucun budget dans le mois (Budgets) ou aucun objectif (Objectifs).
- **Pourquoi** : ces personnages jouent déjà dans les vidéos des Carnets, et un écran vide doit donner envie de commencer.
- **À savoir** : les dessins de `public/mipops/` ne se modifient pas. `offlineReady.ts` les garde d'avance pour les écrans ouverts sans réseau. Jamais de Mipop près d'un dépassement, d'un découvert ou d'une dette. Chloé reste la mascotte principale.

### Budgets : le nom de la catégorie n'est plus caché sur téléphone (#108)

- **Ce qui change** : sur téléphone, « Dépassé », « Attention » ou « Maîtrisé » s'affiche sous le nom de la catégorie. La progression tient sur une ligne, montant de trop compris.
- **Pourquoi** : à 375 px, le badge recouvrait la fin de « Restaurants », et « 60,00 € de trop » passait à la ligne.

### Budgets : en supprimer un seul, et un dépassement lisible à 0 € (#107)

- **Ce qui change** : chaque carte a un bouton « Supprimer ce budget », avec confirmation. Les dépenses et les autres budgets ne changent pas. Un budget à 0 € garde sa valeur : dès la première dépense, la barre est pleine et rouge, avec « 60,00 € de trop » à la place de « 0 % ». Budget dépassé : la page écrit « Vous avez dépassé votre budget de 60,00 € ». L'accueil et les statistiques suivent la même règle.
- **Pourquoi** : pour enlever un budget, il fallait vider tout le mois ou le mettre à 0 €. On lisait alors « Dépassé », « utilisé à 0 % » et « Il vous reste donc -60,00 € ».
- **À savoir** : le calcul est dans `getBudgetProgress` (`src/lib/budgetProgress.ts`, testé). À 100 % pile, le budget est tenu : la barre générale reste jaune, comme celle de la carte. Avant de supprimer, la carte annule une limite pas encore envoyée, qui recréerait le budget.

### Budgets : préparer le mois suivant (#106)

- **Ce qui change** : sur la page Budgets, la flèche « Mois suivant » va un mois après le mois en cours. « Reprendre les budgets de ce mois » y copie les catégories et leurs limites, et n'ajoute que celles qui manquent. On voit le total prévu et les revenus fixes attendus, sans « Dépensé » ni « Alertes ».
- **Pourquoi** : il fallait attendre le 1er pour régler les limites du mois.
- **À savoir** : rien n'est copié tout seul. La reprise relit le mois en base avant d'écrire, pour ne pas écraser une limite réglée sur un autre appareil ou par l'autre personne (la table n'a pas de contrainte unique). Le mois suivant n'existe que pour les pages qui appellent `useSelectedMonth({ canPrepare: true })` ; les statistiques restent au mois en cours.

### Le bouton « Virement » grisé dit pourquoi (#105)

- **Ce qui change** : avec un seul compte, « Ajoutez un deuxième compte pour faire un virement » s'affiche sous le bouton.
- **Pourquoi** : le bouton était grisé sans aucune explication. Le message prévu ne s'affichait qu'une fois « Virement » choisi, donc jamais.
- **À savoir** : un compte clôturé ne compte pas.

### Nouveau mouvement : des catégories adaptées au type (#104)

- **Ce qui change** : une dépense ne propose plus « Revenus ». Un revenu propose Revenus, Épargne, Investissements et Autre. Une case « C'est un remboursement » affiche à la place les catégories de dépense. Même tri quand on note un écart avec la banque.
- **Pourquoi** : on pouvait ranger une dépense dans « Revenus », ou un salaire dans « Courses » : il devenait alors un remboursement et faisait baisser les courses.
- **À savoir** : les mouvements existants ne changent pas. En les modifiant, leur catégorie reste proposée même si elle ne convient plus. Listes dans `src/lib/movementCategories.ts`, testé.

### Prévision : plus de case vide (#103)

- **Ce qui change** : sur ordinateur, « Dépenses restantes estimées » prend toute la largeur quand aucun revenu n'est attendu.
- **Pourquoi** : il restait un trou à côté, depuis que l'équilibre du mois a sa propre ligne.

### « Votre fin de mois » juge l'argent restant, pas l'absence de revenu (#102)

- **Ce qui change** : le bloc donne deux réponses séparées. L'argent restant en fin de mois : « À découvert » sous 0 €, « Fin de mois juste » sous un quart d'un mois de dépenses habituel, « Fin de mois large » au-delà. L'équilibre du mois : revenus au-dessus des dépenses, à l'équilibre (5 % d'écart ou moins) ou dépenses au-dessus des revenus. Sans revenu noté ni attendu, le bloc écrit « Ajoutez vos revenus du mois pour une prévision plus fiable. », avec un bouton qui ouvre le formulaire réglé sur « Revenu ». Moins de 14 jours après le premier mouvement, l'estimation est dite provisoire.
- **Pourquoi** : avec 1 205,20 € sur le compte et une seule dépense de 45,30 €, l'accueil annonçait « Ça passe, mais de peu ». La règle regardait seulement si les dépenses dépassaient les revenus, jamais combien il restait.
- **À savoir** : l'épargne n'est plus comptée dans ce montant (sauf s'il n'y a que des livrets), il est donc plus bas qu'avant pour qui a un livret, et peut passer « À découvert ». Un mois habituel est la moyenne des 3 mois précédents suivis, jamais moins que les charges fixes actives ; un premier mois commencé après le 7 est écarté, il est trop incomplet.

## 2026-12-28

### Notifications et rappel d'essai : une seule version des textes (#101)

- **Ce qui change** : l'option `tutoiement` de `PushCard` et de `buildTrialReminder` est retirée. Rien ne change à l'écran, ce carnet vouvoyait déjà.
- **Pourquoi** : elle ne servait qu'au Carnet de sport, qui passe au vouvoiement.
- **À savoir** : ces deux fichiers restent identiques dans les 3 carnets.

### Page « Cette page n'existe pas » (#100)

- **Ce qui change** : une adresse inconnue affiche une page avec Chloé, un retour à l'accueil et des liens vers les trois carnets, avec un vrai code 404.
- **Pourquoi** : une adresse inconnue répondait comme une page normale (code 200), puis renvoyait à l'accueil sans explication. Les moteurs de recherche pouvaient garder de fausses pages.
- **À savoir** : `vercel.json` cite maintenant chaque page. Une nouvelle page de `App.tsx` doit y être ajoutée, sinon elle répond 404 au rechargement ; `src/lib/siteRoutes.test.ts` le vérifie. `/auth` et `/rejoindre/:code` mènent à l'accueil pour une personne connectée : ne pas les retirer.

### L'adresse de contact n'est plus copiée ici (#99)

- **Ce qui change** : rien à l'écran. L'adresse de contact est retirée du code ; l'écran de fin d'essai mène toujours à l'abonnement.
- **Pourquoi** : elle ne servait qu'à un lien de secours jamais affiché, et doublait celle de la vitrine.
- **À savoir** : la seule adresse de contact est `LINKS.CONTACT_EMAIL`, dans `src/config.ts` du dépôt vitrine-carnet. Ne pas en remettre une copie ici.

### « Tarifs » mène aux prix (#98)

- **Ce qui change** : le lien « Tarifs » du pied de page ouvre les prix de lescarnets.app. « Mon abonnement » ouvre toujours l'espace personnel.
- **Pourquoi** : les deux liens menaient à l'espace personnel, qui demande de se connecter avant de montrer un prix.

### Depuis la démo, le formulaire d'inscription est tout de suite à l'écran (#97)

- **Ce qui change** : sur téléphone, « Créer mon carnet » montre le formulaire en premier, avant la présentation. La page de connexion ne change pas.
- **Pourquoi** : le bouton ouvrait bien l'inscription, mais il fallait faire défiler toute la présentation pour voir le formulaire.
- **À savoir** : test sur téléphone et ordinateur, qui vérifie que le champ est visible sans défiler.

## 2026-12-27

### Devise : l'écran suit toujours le dernier choix (#96)

- **Ce qui change** : la devise affichée est relue au moment où une page se met à l'écoute des changements.
- **Pourquoi** : un changement arrivé juste pendant l'ouverture d'une page pouvait passer inaperçu. Même motif que le planning des recettes ; ici, sans perte possible.

### Devise et filtres : le choix en cours est annoncé (#95)

- **Ce qui change** : dans Réglages (devise) et Budgets (filtres), un lecteur d'écran dit quel bouton est choisi.
- **Pourquoi** : le choix ne se voyait qu'à la couleur du bouton, repéré pendant les tours de vérification.

### Réglages du carnet d'exemple : plus de compte imaginaire (#94)

- **Ce qui change** : sans compte, la page Réglages montre un encart « Vous n'avez pas encore de compte » avec un bouton d'inscription, puis les préférences. L'adresse, l'abonnement et « Se déconnecter » n'apparaissent plus qu'aux personnes connectées. Même chose dans le menu du compte.
- **Pourquoi** : tour du site sans compte. Le carnet d'exemple affichait « Essai gratuit : 14 jours restants » et « Déconnectez-vous de cet appareil » à un visiteur qui n'avait rien créé.

### Comparer un compte avec la banque (#93)

- **Ce qui change** : sur la page Comptes, « Comparer avec la banque » demande le solde affiché par la banque et montre l'écart. Le carnet cherche d'où il vient (échéance pas encore notée, mouvement noté deux fois, dépense notée en revenu, paiement pas encore passé), puis propose de noter l'écart comme un mouvement ou de corriger le solde seul.
- **Pourquoi** : une dépense oubliée finit toujours par écarter le carnet du compte réel. On ne pouvait qu'écraser le solde, et l'oubli manquait ensuite dans les statistiques. De plus, toucher le montant de la carte puis en sortir réécrivait le solde affiché, même sans changement : un mouvement noté entre-temps depuis un autre appareil pouvait être effacé du solde.
- **À savoir** : le montant ne se modifie plus directement sur la carte. Une piste n'est donnée que si elle explique l'écart au centime près. La correction est refusée si le solde a changé en base entre-temps. Sans réseau, la comparaison attend, car le solde affiché peut dater. Une case « à découvert » remplace le signe moins, absent de certains claviers de téléphone.

### Moins de déploiements Vercel (#92)

- **Ce qui change** : les branches de travail `claude/…` ne créent plus d'aperçu Vercel. Seul `main` est mis en ligne.
- **Pourquoi** : le 26 décembre, la limite quotidienne de déploiements a été atteinte et une mise en ligne du Carnet de recettes a été refusée. Ces aperçus, protégés par une connexion, ne servaient pas.
- **À savoir** : réglage `git.deploymentEnabled` de `vercel.json`, le même dans les 4 dépôts. Une branche `claude/…` n'a plus de contrôle « Vercel » sur sa PR. Un déploiement refusé pour cause de limite ne repart pas seul : il faut un nouveau commit sur `main` ou « Redeploy » dans Vercel.

## 2026-12-26

### Les remboursements baissent la dépense (#91)

- **Ce qui change** : de l'argent reçu rangé dans une catégorie de dépense (Shopping, Restaurants, Santé…) compte comme un remboursement. La dépense et le budget de cette catégorie baissent, les revenus ne bougent pas. Chaque dépense a un bouton « Noter un remboursement » qui remplit le formulaire. À l'import, une ligne « Remboursement Carrefour » est proposée en Courses.
- **Pourquoi** : 120 € de restaurant dont 90 € rendus par des amis comptaient pour 120 € de dépenses et 90 € de revenus. Le budget paraissait dépassé, et les revenus gonflés.
- **À savoir** : les mois passés suivent aussi cette règle, leurs totaux peuvent donc changer un peu ; le résultat du mois et les soldes, eux, restent les mêmes. Un revenu récurrent (loyer perçu, aide au logement) reste un revenu. Dans « Autre », il faut que le nom commence par « Rembours… ». Le remboursement compte dans le mois où il est reçu. Le calendrier des dépenses garde ce qui est sorti chaque jour. Règle unique dans `src/lib/spending.ts`, reprise par le Hub. Aucun changement en base.

### Répartir un ticket entre plusieurs catégories (#90)

- **Ce qui change** : dans une dépense, « Répartir entre plusieurs catégories » sort du total ce qui va ailleurs (80 € dont 25 € en Shopping), et le reste va à la catégorie principale. Cela marche aussi en modifiant une dépense déjà notée ou importée du relevé.
- **Pourquoi** : un ticket de supermarché comptait en entier dans une seule catégorie, ce qui faussait les budgets.
- **À savoir** : chaque partie est un mouvement à part, nommé « Carrefour (Shopping) ». Ce nom évite qu'un seul achat passe pour une habitude ou un abonnement, et permet de reconnaître le ticket entier quand on réimporte le relevé : si on le change à la main, le relevé proposera de nouveau la ligne. Règles dans `src/lib/splitMovement.ts`. Aucun changement en base.

### Un lien direct vers l'inscription (#89)

- **Ce qui change** : l'adresse `/auth?inscription` ouvre le formulaire d'inscription. Sans ce mot, la page s'ouvre toujours sur la connexion.
- **Pourquoi** : « Créer mon compte » et « Essayer gratuitement », sur lescarnets.app, menaient à l'écran de connexion. Il fallait trouver soi-même l'onglet d'inscription.
- **À savoir** : les adresses utilisées par la vitrine sont dans son `src/config.ts` (`signupUrl`).

### L'exemple ne montre plus une échéance dépassée (#89)

- **Ce qui change** : dans le carnet d'exemple, l'objectif « Vacances » a toujours une échéance dans sept mois.
- **Pourquoi** : la date était écrite en dur (1er août 2026). Depuis, les visiteurs voyaient « Échéance dépassée ».
- **À savoir** : toutes les dates de `budgetDemoData.ts` se calculent à partir du mois en cours, ne pas en écrire en dur.

## 2026-12-25

### Se déconnecter n'agit que sur l'appareil utilisé (#88)

- **Ce qui change** : « Se déconnecter » ferme la session de cet appareil seulement. Les quatre sites restent liés dans le même navigateur.
- **Pourquoi** : la déconnexion fermait toutes les sessions du compte. Se déconnecter sur l'ordinateur obligeait à se reconnecter sur le téléphone.
- **À savoir** : `signOut` de Supabase agit partout par défaut, toujours préciser `scope: 'local'`. Pour fermer les autres appareils (téléphone perdu), il faut changer de mot de passe depuis le Hub.

### La devise choisie s'affiche partout (#87)

- **Ce qui change** : avec le franc suisse, le dollar ou la livre, le solde des comptes, les placements, les graphiques, les filtres de montant et les exports affichent la bonne devise. La recherche comprend « 850 CHF », et l'import de relevé accepte les montants suivis de leur code de devise.
- **Pourquoi** : ces endroits gardaient « € » écrit en dur, à côté de montants déjà dans l'autre devise.
- **À savoir** : ne jamais écrire « € » dans un texte de l'appli : `formatCurrency`, ou `getCurrency().symbol` pour le symbole seul. Les boutons « Modifier », « Supprimer » et « Clôturer » des cartes disent aussi de quoi il s'agit aux lecteurs d'écran.

### Annuler un lien « Budget à deux » (#86)

- **Ce qui change** : un lien d'invitation déjà créé reste affiché dans les réglages, avec « Annuler ce lien ». Une fois annulé, plus personne ne peut entrer avec.
- **Pourquoi** : un lien envoyé à la mauvaise personne ouvrait tout le carnet pendant 7 jours sans recours. Après 5 liens créés, il fallait attendre une semaine pour en faire un autre.
- **À savoir** : l'annulation efface tous les liens pas encore utilisés. La base l'autorisait déjà (migration 0022).

### Dates, graphiques et recherche : retouches après un troisième essai (#85)

- **Ce qui change** :
  - **Calendrier** : chaque ligne de « Prochains mouvements » donne sa date. Les titres longs s'affichent en entier.
  - **Graphiques sur téléphone** : les soldes sous les colonnes ne se touchent plus, et le montant dépensé ne recouvre plus « Budget prévu » quand les deux sont proches.
  - **Recherche** : la touche Entrée ouvre le premier résultat.
  - **Montants** : au-delà de 999 999 999 €, la saisie est refusée comme une faute de frappe.
  - **Petits écrans avec texte agrandi** : dettes, objectifs et avis ne débordent plus.
- **Pourquoi** : la liste « à venir » mélangeait le jour même et le mois suivant sans dire quand, et un numéro collé par erreur dans un montant cassait l'accueil.
- **À savoir** : la limite est `MAX_AMOUNT` dans `src/lib/amounts.ts`.

### Échéance d'un objectif comptée en jours du calendrier (#84)

- **Ce qui change** : le nombre de jours restants ne change plus en milieu de journée, et un objectif n'est « dépassé » que le lendemain de sa date. Le jour même, la carte dit « aujourd'hui ».
- **Pourquoi** : un objectif pour demain affichait « 2 jours » le matin et « 1 jour » l'après-midi ; le jour même, il était annoncé « dépassé » dès midi.

### Montants écrits à l'anglaise (#83)

- **Ce qui change** : « 1,234.56 » tapé ou collé dans un montant donne 1 234,56 €. Une écriture ambiguë comme « 12,34.5 » est refusée avec le message habituel.
- **Pourquoi** : pendant un second essai du site en ligne, « 1,234.56 » s'est enregistré à 1,23 €, sans avertissement.
- **À savoir** : l'import de relevé lisait déjà les deux écritures. Une virgule seule reste une décimale (« 1,234 » = 1,23 €).

### Corrections après un essai complet sur le site en ligne (#82)

- **Ce qui change** :
  - **Export PDF** : les boutons « Exporter PDF » et « Relevé PDF » ouvrent la feuille à imprimer.
  - **Patrimoine** : mettre de l'argent de côté dans un objectif ou un fonds ne fait plus baisser le patrimoine. « Argent liquide non affecté » ne retire plus deux fois cette somme.
  - **Saisie gardée** : un formulaire ouvert par le menu « + » garde son texte après un rechargement, comme celui ouvert par le bouton de la page (mouvements, charges fixes, objectifs, dettes, placements).
  - **Objectifs** : ouvrir puis fermer le formulaire vide ne le fait plus réapparaître à la visite suivante.
  - **Charges fixes** : une charge déjà réglée ce mois-ci annonce son prochain passage, plus « Aujourd'hui ».
  - Le taux d'une dette s'écrit avec une virgule.
- **Pourquoi** : le site en ligne a été essayé fonction par fonction avec un compte de test. L'export PDF disait « fenêtre bloquée » à tout le monde, quel que soit le navigateur.
- **À savoir** : `window.open` avec `noopener` rend toujours `null` : ne pas le remettre dans l'export. Le montant « déjà mis de côté » tapé à la main n'est pas ajouté au patrimoine, car il est en général encore sur un compte (`getSetAside`). Six gestes de plus sont rejoués par `npm run e2e`.

### Grande revue du budget : filtres, import, chiffres (#81)

- **Ce qui change** :
  - **Filtres** : la recherche des mouvements ignore les accents, les majuscules
    et l'ordre des mots, et trouve aussi un montant. On peut filtrer par compte,
    voir le total de la sélection, et les filtres restent après un rechargement
    ou un retour. La recherche générale utilise les mêmes règles.
  - **Budgets** : « Voir ces dépenses » ouvre les mouvements d'une catégorie.
    Un budget utilisé à 100 % n'est plus annoncé « dépassé ».
  - **Import de relevé** : le tableau est trouvé même après l'en-tête de la
    banque, les anciens fichiers gardent leurs accents, « Date valeur » n'est
    plus prise pour un montant, et les lignes déjà notées sont décochées.
  - **Catégories proposées** : mots entiers seulement, et le mot le plus précis
    l'emporte (« Uber Eats » va aux restaurants, plus aux transports).
  - **Abonnements repérés** : des courses fréquentes ne sont plus proposées, et
    une proposition écartée ne revient plus.
  - **Patrimoine** : même calcul sur l'accueil, l'analyse et la page Patrimoine.
    Un compte d'investissement compte tant qu'aucun placement n'est détaillé.
  - **Choix d'une personne** : il s'applique à toute l'analyse et aux
    abonnements. Les budgets restent comparés aux dépenses de tout le foyer.
  - **Objectifs et dettes** : plus de « Terminé » à 99,6 %. Une dette peut être
    suivie sans mensualité.
  - **Calendrier** : en fin de mois, les prochains mouvements montrent aussi le
    mois suivant.
  - « Entrée » valide un solde ou la valeur d'un placement, et la démo ne dit
    plus qu'une charge a été notée.
- **Pourquoi** : essai de toutes les pages comme une personne qui s'en sert, à
  la suite de filtres qui donnaient de mauvais résultats.
- **À savoir** : règles pures et testées dans `src/lib/movementFilter.ts`,
  `csvImport.ts` et `netWorth.ts`. Un mouvement identique (même compte, même
  jour, même montant) est décoché à l'import mais reste cochable. La fausse base
  des tests rend maintenant la ligne supprimée, comme la vraie.

### Un onglet resté ouvert récupère la nouvelle version (#80)

- **Ce qui change** : après une mise en ligne, ouvrir une page depuis un onglet resté ouvert recharge le carnet une fois, puis affiche la page. Les fichiers disparus répondent maintenant « introuvable » au lieu de la page d'accueil. Les situations normales (mot de passe faux, session expirée, réseau coupé) ne sont plus signalées comme des erreurs.
- **Pourquoi** : la console montrait « Cannot read properties of undefined (reading 'default') », « Unexpected token '<' » et « Failed to fetch dynamically imported module ». Le rechargement existait déjà, mais il retenait l'erreur et React plantait avant qu'il ait lieu.
- **À savoir** : `src/lib/chunkReload.ts` est appelé par `ErrorBoundary`, donc seulement pour une page à afficher. Un chargement en arrière-plan qui échoue ne recharge rien. La liste des situations normales est dans `isExpected` (`errorThrottle.ts`), identique dans les 4 dépôts.

### Gestes importants rejoués avant chaque fusion (#79)

- **Ce qui change** : à chaque proposition de modification, un navigateur ouvre le carnet comme sur un
  téléphone et refait les gestes qui comptent : noter une dépense et vérifier le solde, la même avec un double appui, avec une
  réponse perdue en route, sans réseau, et confirmer une charge fixe.
  Il ouvre aussi les pages principales, qui doivent s'afficher sans erreur ni débordement.
- **Pourquoi** : les tests existants vérifient les calculs, pas ce qui se passe à l'écran. Une séance
  introuvable ou un solde faux se découvrait à l'usage.
- **À savoir** : contrôle « Gestes importants » sur GitHub, `npm run e2e` sur un ordinateur. Une base en
  mémoire remplace la vraie : aucun compte n'est touché, mais les droits et les fonctions SQL ne sont
  pas vérifiés par ces tests.

## 2026-12-24

### Notifications sur téléphone (#78)

- **Ce qui change** : le jour d'une charge ou d'un revenu fixe, une notification le
  rappelle, même carnet fermé. L'heure se choisit, et l'interrupteur est coupé
  par défaut (Réglages).
- **Pourquoi** : les rappels du jour ne se voyaient qu'en ouvrant le carnet.
- **À savoir** : demande la fonction `send-push` et la migration `0033` (dépôt
  vitrine-carnet) ; sans elles, rien n'est proposé. Le réglage vaut pour un
  appareil. Sur iPhone, le carnet doit être sur l'écran d'accueil. Se
  déconnecter arrête les envois sur l'appareil. Les montants n'y sont
  jamais écrits, car un écran verrouillé se lit par-dessus l'épaule.

### Un mouvement et ses soldes enregistrés ensemble (#77)

- **Ce qui change** : ajouter, modifier ou supprimer un mouvement se fait en une seule écriture : la ligne, les soldes des comptes, la dette ou l'épargne liée. Tout passe, ou rien ne change.
- **Ce qui change** : si la réponse se perd en route, le carnet renvoie la même demande sans la compter deux fois. Cela vaut aussi quand on revalide un remboursement ou une mise de côté après un échec.
- **Pourquoi** : le carnet faisait trois à cinq écritures à la suite. Une coupure au milieu laissait un solde faux, avec le message « rechargez la page et vérifiez les soldes ».
- **À savoir** : demande la migration `0031` (vitrine-carnet). Sans elle, l'ancien chemin sert encore. Un envoi commencé avec une méthode se termine toujours avec la même.
- **À savoir** : règle le cas noté au #76 (envoi coupé, puis même échéance confirmée sur un autre appareil).
- **À savoir** : la base calcule à partir du mouvement qu'elle contient, pas de celui affiché. Les règles de `transactionEffects.ts` et de `save_movement` doivent rester identiques.

## 2026-12-23

### Charges fixes à confirmer le jour venu (#76)

- **Ce qui change** : quand le jour d'une charge ou d'un revenu fixe arrive, l'accueil et la page « Abonnements » demandent « C'est passé sur votre compte ? ». Un appui note le mouvement et change le solde. On peut corriger le montant et le jour, passer le mois, ou tout noter d'un coup.
- **Ce qui change** : si un mouvement ressemblant est déjà noté, le carnet demande si c'est le même au lieu d'en ajouter un. Même nom et même montant à moins de 10 jours : il ne demande rien.
- **Ce qui change** : le calendrier ne montre plus deux fois une charge déjà notée. La prévision de fin de mois compte aussi les charges dont le jour est passé mais qui ne sont pas confirmées.
- **Pourquoi** : le loyer, le salaire et les abonnements étaient à retaper chaque mois, alors que le carnet connaissait déjà leur montant et leur date.
- **À savoir** : demande la migration `0030` (vitrine-carnet). Sans elle, rien ne s'affiche et l'ancien calcul reste en place.
- **À savoir** : rien n'est rattrapé pour les échéances d'avant la migration, d'avant la création de la charge ou pendant une pause. Elles sont supposées déjà comptées dans le solde.
- **À savoir** : l'identifiant du mouvement se calcule à partir de la charge et du mois (`movementIdFor`). Deux appareils qui confirment la même échéance ne créent qu'un mouvement et ne changent le solde qu'une fois. Cas non couvert : un envoi coupé en route, puis la même échéance confirmée sur un autre appareil avant la reprise ; le solde du compte est alors à vérifier.

### Grand ménage : gros fichiers découpés, code mort retiré (#75)

- **Ce qui change** : rien à l'écran, sauf l'icône de l'invitation à créer un
  compte dans la démo. Le fichier central du carnet passe de 2 111 à moins de
  1 170 lignes : budgets, récurrents, objectifs, dettes et placements ont chacun
  leur fichier. Les pages Budgets, Calendrier, Investissements, Patrimoine et
  Statistiques sont découpées en morceaux. Les fonctions copiées à l'identique
  sont écrites une seule fois.
- **Pourquoi** : ces fichiers étaient trop longs pour être modifiés sans risque,
  et une correction devait parfois être faite à trois endroits.
- **À savoir** : l'ancienne copie du webhook de paiement est supprimée. Elle
  contenait encore un défaut corrigé en août dans vitrine-carnet (un abonné actif
  pouvait être bloqué) : la redéployer aurait cassé l'abonnement. La notice
  `SETUP-PAIEMENT.md`, dépassée, part avec elle. Les fonctions qui écrivent de
  l'argent ont été déplacées mot pour mot.

### Un carnet de plus de 1 000 mouvements s’affiche en entier (#74)

- **Ce qui change** : le carnet lit tous les mouvements et tous les budgets, même
  au-delà de 1 000 lignes.
- **Pourquoi** : la base rend au plus 1 000 lignes par lecture, sans le dire. Après
  un import bancaire ou deux ans d'usage, les plus anciens mouvements auraient
  disparu des listes et des statistiques. Les soldes n'étaient pas concernés.
- **À savoir** : `src/lib/readAllRows.ts` (testé), identique dans les trois
  carnets. Toute nouvelle liste qui grandit avec le temps passe par lui.

### Clôturer un compte bancaire sans perdre son historique (#73)

- **Ce qui change** : un compte déjà utilisé se clôture. Il n'est plus proposé à
  la saisie, ses mouvements restent dans les transactions et les statistiques,
  et on peut le rouvrir depuis « Comptes clôturés ». Il faut un solde à 0 € et
  aucune charge fixe active dessus. Un compte jamais utilisé se supprime
  toujours, après une vérification en base.
- **Pourquoi** : un compte fermé à la banque restait dans toutes les listes pour
  toujours. Et dans un budget à deux, supprimer un compte que l'autre personne
  venait d'utiliser aurait effacé ses mouvements avec lui.
- **À savoir** : demande la migration `0028` de la vitrine (`accounts.closed_at`).
  Sans elle, le bouton « Clôturer » ne s'affiche pas et rien ne change.

### « Réinitialiser » n'efface plus tous les mois, et pages vides allégées (#72)

- **Ce qui change** : sur Budgets, « Vider ce mois » supprime les limites du mois
  affiché, et seulement celles-là. Le bouton « Réinitialiser » des objectifs est
  retiré : on supprime un objectif ou un fonds depuis sa carte, avec
  confirmation. Le carnet attend ses données avant de s'afficher, et propose
  « Réessayer » si elles n'ont pas pu être lues. Transactions, budgets et
  objectifs n'affichent chiffres, filtres et exports que s'il y a quelque chose
  à montrer. La visite guidée passe de 12 à 5 étapes et ne s'ouvre plus seule
  pour quelqu'un qui a déjà des comptes. La carte « Défi du mois » disparaît.
- **Pourquoi** : la fenêtre annonçait le mois affiché, mais effaçait les budgets
  de tous les mois. Sur les objectifs, un seul toucher effaçait tout, sans
  question. Pendant le chargement, un carnet rempli montrait « Créez votre
  premier compte ». Le défi, lui, était figé à 100 € et promettait des badges
  qui n'existent pas.
- **À savoir** : `isBudgetLoading` ne redevient vrai qu'en changeant de carnet,
  jamais pendant une relecture : la page affichée serait démontée, et la saisie
  en cours avec.

### Connexion et menus lisibles par un lecteur d'écran (#71)

- **Ce qui change** : le téléphone propose l'adresse et le mot de passe enregistrés à la connexion. Le bouton « Ajouter », les menus du pied de page et le bandeau de démo ont un nom pour les lecteurs d'écran.
- **Pourquoi** : contrôle automatique d'accessibilité passé sur toutes les pages, sur téléphone.

### Le budget s'ouvre et note les dépenses sans réseau (#70)

- **Ce qui change** : sans réseau, le carnet s'ouvre sur sa dernière copie, sans
  redemander de connexion. On peut noter une dépense, un revenu ou un virement :
  il porte l'étiquette « À envoyer », compte tout de suite dans les soldes
  affichés, se corrige ou se supprime, et part au retour du réseau. Un bandeau
  jaune prévient. Le budget à deux rouvre le bon carnet.
- **Pourquoi** : hors ligne, le carnet affichait la page de connexion ou un
  carnet vide, et une dépense notée à la caisse était refusée.
- **À savoir** : le reste (comptes, budgets, objectifs, dettes, modification d'une
  dépense déjà enregistrée) demande toujours du réseau. Chaque solde s'écrit
  maintenant « de X à Y » : s'il a bougé entre-temps, on repart du nouveau. En cas
  de doute après une coupure, un message demande de vérifier le solde. Les copies
  s'effacent à la déconnexion ; les mouvements pas encore envoyés restent sur
  l'appareil et partent à la reconnexion du même compte.

### Fin des icônes « étincelles » (#69)

- **Ce qui change** : l'écran de connexion, la fin d'essai, les abonnements
  détectés, les conseils et la visite guidée ont une icône qui dit de quoi il
  s'agit (deux personnes, calendrier, loupe, tirelire, main). L'encart « Interface
  moderne » de la connexion présente maintenant le budget à deux.
- **Pourquoi** : l'icône « étincelles » ne voulait rien dire et est exclue par
  les règles du dépôt.

### Le même style visuel dans les trois carnets (#68)

- **Ce qui change** : barre du haut, menus déroulants, menu mobile, barre
  d'onglets, bandeaux de page, cartes, chiffres clés, boutons, champs et listes
  de choix ont maintenant la même forme, les mêmes tailles et les mêmes ombres
  dans les recettes, le budget et le sport. Seule la couleur change.
- **Dans ce carnet** : une seule carte pour les chiffres clés (11 copies
  supprimées), deux par ligne sur téléphone, bandeau sur « Réglages » et sur
  « Gérer » / « Analyse », nom du carnet lisible en entier dans la barre du
  haut, bandeau de démo placé sous cette barre.
- **Pourquoi** : en passant d'un carnet à l'autre, les arrondis, les ombres, les
  menus et les boutons différaient, et des cartes encadrées s'empilaient les
  unes dans les autres.
- **À savoir** : ces styles vivent dans `src/pop.css`, **identique dans les trois
  dépôts** : une modification se reporte partout, comme pour
  `ui/PopDropdown.tsx`, `ui/NavDrawer.tsx` et `ui/StatCard.tsx`. Une carte posée
  dans une carte devient d'office une tuile sans ombre.

### Mot de passe oublié et messages de connexion en français (#67)

- **Ce qui change** : l'écran de connexion a un lien « Mot de passe oublié ? » qui ouvre la page de `lescarnets.app`. Les refus de connexion s'affichent en français.
- **Pourquoi** : une personne qui oubliait son mot de passe restait bloquée, avec un message en anglais (« Invalid login credentials »).
- **À savoir** : la page est dans le dépôt vitrine, car le compte est commun aux trois carnets. Traductions dans `src/lib/authErrors.ts` : un message inconnu est affiché tel quel.

### Message d'inscription plus clair (#66)

- **Ce qui change** : après une inscription, le message dit de toucher le bouton de l'e-mail reçu et de regarder dans les indésirables s'il n'est pas là.
- **Pourquoi** : les e-mails de confirmation peuvent arriver dans les indésirables, et rien ne le disait.

### Le carnet se met à jour au retour dans l'appli (#65)

- **Ce qui change** : quand on revient dans l'appli, les mouvements ajoutés par l'autre personne du budget ou sur un autre appareil apparaissent sans recharger la page.
- **Pourquoi** : le carnet n'était lu qu'à l'ouverture, un onglet laissé ouvert montrait des soldes dépassés.
- **À savoir** : `src/lib/onReturn.ts` (identique dans les trois carnets) : après 30 secondes d'absence, relecture discrète, abandonnée si une fenêtre ou un champ est actif, ou si la personne touche l'écran pendant la lecture.

## 2026-12-22

### Soldes justes à deux ou sur deux appareils (#64)

- **Ce qui change** : quand deux personnes ou deux appareils enregistrent des mouvements chacun de leur côté, tous sont comptés dans le solde, la dette ou l'épargne. Supprimer un mouvement déjà supprimé ailleurs ne recrédite plus le compte.
- **Pourquoi** : le nouveau montant était calculé à partir de celui affiché à l'écran. Le second enregistrement effaçait donc l'effet du premier.
- **À savoir** : chaque calcul relit d'abord le montant en base (`saveAccountBalanceUpdates` et les fonctions `save…Updates`), ne jamais repartir de l'état affiché. L'écran de l'autre appareil se met à jour à son prochain mouvement ou au rechargement. Deux enregistrements à la même fraction de seconde peuvent encore se croiser. Les soldes faussés avant cette date sont à corriger sur la page Comptes.

### Montants au centime et milliers acceptés (#63)

- **Ce qui change** : tous les montants s'enregistrent au centime (« 12,345 » devient 12,35 €) et « 1 234,56 » ou « 1.234,56 » se tapent sans erreur, filtres compris. Les soldes, dettes et épargnes sont arrondis après chaque mouvement.
- **Pourquoi** : essai complet sur la vraie base. Un montant à trois décimales était accepté et laissait un solde comme 507,55499999999995.
- **À savoir** : une seule lecture des montants, `parseAmount` dans `src/lib/amounts.ts` ; les taux gardent leurs décimales avec `parseDecimal`. Un solde déjà mal arrondi se corrige au prochain mouvement.

### Curseurs de montants, choix au toucher et habitudes (#62)

- **Ce qui change** : les catégories et les comptes (avec leur solde) se
  choisissent en les touchant, sans menu à dérouler. À l'ajout d'une
  transaction, « Vos habitudes » propose ce qui revient au moins deux fois sur
  90 jours : un toucher remplit tout, le montant reste modifiable. Un curseur
  règle les montants qu'on ajuste : budget du mois (repère : dépense moyenne
  des derniers mois), mise de côté, remboursement (solde restant sur le
  compte), mensualité d'une dette et d'un fonds (durée restante), jour du mois
  d'une charge fixe. Toucher la valeur permet de la taper au centime.
- **Pourquoi** : reprendre dans ce carnet ce qui a servi dans le carnet de
  sport. Le montant d'une transaction reste tapé : on le connaît au centime,
  un curseur n'y servirait à rien.
- **À savoir** : le budget du mois s'enregistre quand le curseur se pose
  (0,7 s). « Revenus » n'est plus proposé pour un nouveau budget ; un budget
  existant sur cette catégorie reste affiché.

### Enregistrements refusés et soldes après un import CSV (#62)

- **Ce qui change** : quand un enregistrement échoue, le formulaire reste ouvert
  avec la saisie et dit quoi faire. Le bandeau d'erreur s'affiche sur toutes
  les pages. L'import d'un relevé met à jour le solde pour chaque ligne et,
  s'il est interrompu, reprend à la suite sans doublon.
- **Pourquoi** : sur la plupart des pages, un échec fermait le formulaire sans
  rien dire et la saisie était perdue. À l'import, chaque ligne repartait du
  solde de départ : le solde enregistré ne comptait que la dernière.
- **À savoir** : les soldes faussés par un ancien import ne sont pas recalculés,
  il faut les corriger sur la page Comptes. Les fonctions d'enregistrement de
  `BudgetContext` rendent `''` si c'est fait, sinon le message : passer par
  `useSaving` dans un formulaire. Si le mouvement est créé mais pas le solde,
  le formulaire se ferme (réessayer créerait un doublon) et le bandeau
  l'explique.

### Budgets mensuels enregistrés sans contrainte en base (#61)

- **Ce qui change** : fixer ou modifier un budget mensuel met à jour la ligne existante, ou la crée s'il n'y en a pas. L'import d'un relevé écarte les dates impossibles (31/02) au lieu de laisser la base les refuser.
- **Pourquoi** : vérification de tous les enregistrements après une panne dans le carnet de sport. L'enregistrement s'appuyait sur une contrainte unique qui n'apparaît dans aucune migration ; sans elle, la base refuse chaque budget.
- **À savoir** : ne pas utiliser `upsert` avec `onConflict` sur des colonnes sans contrainte unique ou clé primaire dans les migrations.

## 2026-12-19

### Accueil : derniers textes trop lisses réécrits (#60)

- **Ce qui change** : l'accueil dit « ce qui est entré, ce qui est sorti et ce qu'il vous reste » au lieu de « Une vue calme et complète ». La carte de prévision s'appelle « Votre fin de mois », l'état « Fin de mois sereine » devient « Fin de mois large », et les messages de santé financière disent concrètement où vous en êtes (part mise de côté, dépenses face aux revenus).
- **Pourquoi** : ces phrases sont apparues sur la capture d'écran de la vitrine en la refaisant ; elles sonnaient comme un texte généré.
- **À savoir** : ces textes sont ceux de la capture « budget » de la vitrine (vitrine-carnet#42).

### Textes réécrits pour ne plus faire « généré par IA » (#59)

- **Ce qui change** : les textes sont plus concrets et décrivent ce que fait l'appli. Les tirets longs « — » sont remplacés par une ponctuation normale, et les formules creuses (« en toute sérénité », « sans prise de tête », « en un clic », « la puissance d'un tableur… », « le même soin ») sont retirées. Les halos flous décoratifs restés dans le code sont supprimés. Zones touchées : Pied de page, page de connexion, accueil d'un nouveau compte, titres des pages Budgets, Dettes et Charges fixes, textes des rubriques, export PDF et balises de partage.
- **Pourquoi** : demande explicite. Aucun carnet ne doit donner l'impression d'avoir été écrit par une IA, ce qui serait un signal d'alerte pour les visiteurs.
- **À savoir** : la règle « Textes sans effet IA » est ajoutée dans `CLAUDE.md`. Le « — » reste admis seul pour une case vide dans un tableau.

### Chloé n'a plus la tête coupée quand elle saute (#58)

- **Ce qui change** : en bas de page, Chloé n'est plus coupée qu'en bas, derrière le bloc. Quand on la touche et qu'elle saute, sa tête reste entière.
- **Pourquoi** : retour sur téléphone : pendant l'animation, le haut de sa tête était tronqué, dans les 4 carnets.
- **À savoir** : le cadre `.chloe-peek-frame` utilise `clip-path: inset(-200% -100% 0 -100%)` au lieu de `overflow: hidden`. Le correctif est identique dans les 4 dépôts.

## 2026-12-18

### Audit connecté : solde, calendrier, charges fixes, mise à jour (#57)

- **Ce qui change** :
  - Comptes : le solde modifiable s'écrit à la française (« 507,04 » et non « 507.04 »).
  - Calendrier : « Jours actifs » est décrit comme « Jours avec mouvement ou échéance » (les charges fixes prévues comptent).
  - Analyse : sans revenus saisis, la carte « Charges fixes » montre leur vrai total mensuel au lieu de « 0,00 € » (couleur neutre).
  - Après une mise en ligne, un onglet resté ouvert se recharge tout seul une fois au lieu de planter en changeant de page.
- **Pourquoi** : audit des pages avec un compte réel (données qu'on ne voit pas en démo), et erreur « Failed to fetch dynamically imported module » vue dans le journal d'erreurs.
- **À savoir** : `src/lib/chunkReload.ts` écoute `vite:preloadError` (rechargement au plus une fois toutes les 10 s).

### Audit : corrections de petits défauts (#56)

- **Ce qui change** :
  - La visite guidée ne démarre plus toute seule quand on arrive par un lien précis (par exemple « Ajouter au budget » depuis les recettes) : elle ne se lance qu'à l'arrivée sur l'accueil.
  - La date proposée pour une nouvelle transaction est la date locale : juste après minuit, ce n'est plus celle de la veille.
  - La touche Échap ferme la fenêtre d'import de relevé (sauf pendant un import en cours), le menu de navigation mobile et le menu d'ajout rapide.
  - Charges fixes : « depuis le compte Compte courant » devient « depuis « Compte courant » ».
- **Pourquoi** : audit complet des carnets (navigation de toutes les pages sur téléphone et ordinateur, clic sur chaque bouton, lecture des textes).
- **À savoir** : nouvelle fonction `localDateKey` (`src/lib/dateKey.ts`) ; ne jamais utiliser `toISOString().slice(0, 10)` pour la date du jour.

### Statistiques : des graphiques clairs et dans le thème (#55)

- **Ce qui change** : la page Statistiques gagne trois visuels — « Vos dépenses, jour après jour » (dépenses cumulées du mois face au mois précédent et au budget prévu, avec bulle au survol), « Vos journées du mois » (calendrier coloré selon la dépense de chaque jour, jours sans dépense et plus grosse journée) et une barre de répartition des catégories en tête de « Où part votre argent ? ». Le graphique des 6 derniers mois est refait : colonnes fines Revenus (Pomme) / Dépenses (Tomate), solde ▲/▼ sous chaque mois, bulle au survol.
- **Pourquoi** : demande d'avoir des visuels analytiques plus parlants, jolis et fidèles à l'identité « Pop autocollant ».
- **À savoir** : graphiques en SVG maison (pas de bibliothèque), dessinés à la largeur réelle pour rester lisibles sur mobile. Les calculs sont purs et testés dans `src/lib/chartData.ts`. Une catégorie garde sa couleur d'un mois à l'autre (les 5 plus dépensières de tout l'historique), les autres vont dans « Autres ». Palette vérifiée pour les daltonismes.

## 2026-12-17

### Avis : accord pour être affiché sur le site des Carnets (#54)

- **Ce qui change** : la page « Avis » propose une case « J’accepte que mon avis soit affiché sur le site des Carnets (sans mon e-mail) », avec un prénom ou pseudo facultatif (40 caractères). Rien n’est publié automatiquement : l’équipe choisit ensuite, dans la console d’administration, quels avis consentants apparaissent sur la page d’accueil de la vitrine.
- **Pourquoi** : rendre la vitrine plus convaincante avec de vrais avis d’utilisateurs, sans jamais en afficher un sans l’accord de son auteur.
- **À savoir** : les colonnes `public_consent` et `public_name` viennent de la migration 0023 (dépôt vitrine-carnet). Tant qu’elle n’est pas appliquée, l’envoi réessaie automatiquement sans ces champs (erreur `PGRST204`/`42703`) : le message n’est jamais perdu, seul l’accord de publication l’est. `src/lib/feedbackRules.ts` reste identique dans les trois carnets.

### Accueil des nouveaux : la liste d'étapes n'apparaît plus en double (#53)

- **Ce qui change** : sur un carnet vide, l'accueil ne garde que la carte d'étapes à cocher (compte, mouvement, budget, objectif) ; la seconde liste « 1. Créer un compte / 2. Ajouter une transaction / 3. Fixer un budget », qui répétait les mêmes étapes, est retirée.
- **Pourquoi** : premiers pas plus clairs, page plus courte sur mobile.
- **À savoir** : le mode démo reste réservé aux visiteurs non connectés (une personne connectée voit toujours ses vraies données).

### Plus rapide et plus lisible : audit vitesse et accessibilité (#52)

- **Ce qui change** : les polices Fredoka et Nunito sont hébergées par l'app (`public/fonts`, licence OFL jointe) au lieu d'être chargées chez Google ; le logo affiché est une petite version WebP (`logo-192.webp`, 10 Ko au lieu de 52 Ko) ; un `robots.txt` est ajouté ; le service worker garde polices et logo pour le hors-ligne (version de cache incrémentée). Contrastes : textes gris passés de `slate-400` à `slate-500` (66 endroits), légendes des cartes de chiffres à 90 % d'opacité au lieu de 75 %, vert profond (`emerald-700`) légèrement assombri. Libellés ajoutés aux filtres des transactions et au montant d'un budget ; la page Avis n'a plus deux zones principales imbriquées.
- **Pourquoi** : audit Lighthouse et axe des pages. La feuille de polices Google bloquait l'affichage (jusqu'à 0,9 s) et envoyait l'adresse IP des visiteurs à Google, un point sensible au regard du RGPD. Le contrôle d'accessibilité relevait des textes sous le contraste minimal (4,5:1) et des champs sans nom lisible par un lecteur d'écran.
- **À savoir** : ne pas remettre de lien vers fonts.googleapis.com. Une nouvelle graisse se déclare dans le bloc `@font-face` en fin de `src/index.css` (les fichiers couvrent déjà 400 à 900). Pour un texte gris secondaire, utiliser `slate-500`/`stone-500` minimum : `-400` est réservé aux icônes et bordures.

### Code allégé : les grosses pages découpées en morceaux (#51)

- **Ce qui change** : les formulaires, cartes et petites fonctions des pages Objectifs, Transactions, Accueil, Dettes, Récurrents, Comptes et Statistiques vivent désormais dans `src/components/<domaine>/` (un fichier par formulaire ou carte, plus un `<domaine>Helpers.ts`). Les calculs de soldes, dettes, objectifs et enveloppes déclenchés par une transaction sortent de `BudgetContext.tsx` vers `src/lib/transactionEffects.ts`, désormais couvert par des tests.
- **Pourquoi** : des fichiers de 1 500 à 2 000 lignes rendaient chaque retouche risquée. Rien ne change à l'écran : le code a seulement été déplacé, pas réécrit.
- **À savoir** : `GoalsPage` passe de 1 940 à 910 lignes, `DebtsPage` et `AccountsPage` sont divisées par deux. `StatsPage` (1 455) et `BudgetContext` (1 760) restent gros car leur cœur est un seul composant : les découper demanderait une vraie réécriture. `PageStatCard` existe encore en plusieurs variantes légèrement différentes selon les pages, laissées telles quelles pour ne rien changer visuellement.

### Fin d'essai : le budget a enfin son bandeau

- **Ce qui change** : un bandeau d'essai s'affiche en haut des pages (« Essai gratuit, il vous reste 9 jours » + « Voir l'offre »). Dans les 3 derniers jours, il passe en jaune, dit « Plus que 2 jours d'essai : abonnez-vous pour garder votre carnet » et ne se masque plus. Chloé le rappelle aussi une fois par jour dans les rappels du jour.
- **Pourquoi** : le budget était le seul carnet sans rappel d'essai (seuls les Réglages en parlaient) : on découvrait la fin de l'essai au moment du blocage.
- **À savoir** : rien pour les abonnés ni en mode démo. Le seuil (3 jours) et le texte du rappel sont communs aux 3 carnets (`TRIAL_ENDING_DAYS`, `buildTrialReminder` dans `src/lib/reminders.ts`). Aucun prix affiché ici : le lien mène au Hub.

### Rappels du jour avec Chloé

- **Ce qui change** : une fois par jour, à l'ouverture de l'accueil, Chloé surgit en bas de l'écran avec un « petit rappel du jour » : charges fixes prélevées et revenus attendus dans les 3 prochains jours (« Loyer : 620,00 € prélevé demain »), d'après les récurrents. Chaque rappel est un lien. Un interrupteur « Rappels du jour » (activé par défaut) permet de les couper.
- **Pourquoi** : donner une raison de revenir chaque jour et éviter les oublis.
- **À savoir** : c'est un rappel **dans l'app**, visible quand on l'ouvre. Une vraie notification sur téléphone fermé demanderait un serveur d'envoi (clés, fonction planifiée), non mis en place. Logique pure et testée dans `src/lib/budgetReminders.ts` ; socle commun `src/lib/reminders.ts` et `src/components/playful/DailyReminder.tsx` (identiques dans les 3 carnets).

### Vérification mobile : petits défauts corrigés

- **Ce qui change** :
  - **Menu mobile** : en ouvrant le menu, une bande censée adoucir le défilement recouvrait le haut du contenu (le nom du carnet). Elle se place maintenant au-dessus, sans rien masquer.
  - **Nouvelle transaction** : le choix Dépense / Revenu / Virement tient sur une ligne au lieu de trois.
  - **Comptes** : le nom d'un compte passe sur deux lignes au lieu d'être coupé (« Compte co… »).
  - **Pourcentages** : une espace insécable empêche le « % » de se retrouver seul à la ligne (« Épargne réalisée à 37 / % »).
  - **Réglages** : le choix du curseur est masqué sur les écrans tactiles, où il n'y a pas de curseur.
- **Pourquoi** : revue complète du carnet en taille téléphone (360 et 390 px). Aucune page ne déborde en largeur ; ces défauts étaient les seuls relevés.
- **À savoir** : pour un nouveau texte avec un pourcentage, écrire `{valeur}&nbsp;%` en JSX ou `\u00a0%` dans une chaîne.

### Les erreurs de sauvegarde remontent enfin au suivi d'erreurs

- **Ce qui change** : en production, chaque `console.error` (sauvegarde ratée, synchro en échec, lecture refusée…) est désormais envoyé dans `client_errors`, avec son contexte (« Erreur lors de la sauvegarde — Failed to fetch »). Les erreurs Supabase (objets `{ message, code }`) sont lues correctement. Une même erreur vue deux fois (ErrorBoundary puis console) ne part qu'une fois.
- **Pourquoi** : le suivi d'erreurs ne voyait que les plantages. Les échecs rattrapés dans des `catch`, ceux qu'un utilisateur subit sans rien dire, restaient invisibles.
- **À savoir** : la console du navigateur garde son comportement. Le plafond de 10 envois par session et l'anti-doublon d'une minute s'appliquent toujours ; la logique de lecture est pure et testée (`fromConsoleArgs` dans `src/lib/errorThrottle.ts`, identique dans les 4 dépôts).

## 2026-12-16

### Nouveau curseur signature : le gant doré

- **Ce qui change** : le curseur par défaut devient un gant d'armure doré qui pointe du doigt, avec une pièce sertie sur le dos de la main (`public/cursor-gant.png`). La « Pièce d'or » et le curseur normal restent au choix dans les Réglages.
- **Pourquoi** : demande d'un curseur « gant tout-puissant ». Le dessin est original, dans le style Pop autocollant (contour encre, jaune Soleil) ; il ne reprend aucun gant de film ou de bande dessinée pour éviter tout risque de droits.
- **À savoir** : les personnes qui avaient déjà choisi la pièce la gardent (préférence locale `cb-cursor`) ; seules les autres voient le gant. Point actif du curseur : le bout de l'index (12, 2).

### Chloé fête les objectifs d'épargne atteints

- **Ce qui change** : quand un versement complète un objectif ou une enveloppe d'épargne, Chloé surgit en bas de l'écran avec une bulle « Objectif atteint ! » et une pluie de cochons et de pièces. Les versements ordinaires gardent la petite explosion habituelle.
- **Pourquoi** : fêter les vraies réussites, pas seulement les clics, pour rendre le carnet plus motivant.
- **À savoir** : la fête passe par `celebrate()` (`src/lib/playful.ts`) et `CelebrationHost` ; elle se déclenche uniquement au franchissement de la cible (`crossedThreshold`), jamais deux fois. Rien ne s'affiche si « Animations ludiques » est coupé.

### Curseur « pièce d'or »

- **Ce qui change** : nouveau curseur signature, une flèche Pomme accompagnée
  d'une pièce d'or €. Il est actif par défaut, comme le gant de cuisine du
  Carnet de recettes. On peut revenir au curseur normal dans les Réglages
  (« Curseur de la souris »).
- **Pourquoi** : donner au budget son petit clin d'œil, comme le gant de
  cuisine des recettes.
- **À savoir** : le choix est enregistré sur l'appareil (clé locale
  `cb-cursor`) et n'est pas synchronisé sur le compte : ça aurait demandé une
  migration. L'image est `public/cursor-piece.png` (32 px, point actif à
  3 px × 3 px). Les champs de saisie gardent le curseur texte.

### Animations ludiques : Chloé vivante et explosions d'emoji

- **Ce qui change** : Chloé sautille et laisse échapper cœurs verts et pièces
  quand on la survole (accueil, visite guidée). Elle surgit au-dessus du pied de
  page en faisant défiler. Des pièces jaillissent quand on enregistre un revenu,
  des billets pour une dépense, un cochon-tirelire quand on met de côté pour un
  objectif. La carte « Santé financière » et le bouton « Ajouter » réagissent
  aussi au clic. L'interrupteur se trouve dans les Réglages.
- **Pourquoi** : rendre les carnets plus vivants et mignons, dans l'esprit du
  curseur « gant de cuisine » : de petites surprises qui récompensent les
  gestes du quotidien.
- **À savoir** : réglage « Animations ludiques » (activé par défaut, clé locale
  `lescarnets-playful`). « Réduire les animations » du système coupe tout.
  Aucun son. Les explosions se déclarent avec `data-burst="🍓,🧁"` (option
  `data-burst-count`) ou `burstAtCenter([...])` après un enregistrement réussi.
  Le code de `src/lib/playful.ts` et de `src/components/playful/` est
  identique dans les 4 dépôts.

### Chasse aux derniers restes de l'ancienne identité

- **Ce qui change** : les boutons principaux (« Ajouter », « Nouvelle
  transaction », « Enregistrer »…) passent de l'encre foncée au **Pomme**, avec
  un texte encre. Le bouton « S'abonner » passe en Soleil. Les barres de
  recherche, les listes déroulantes et les champs sont blancs, avec un contour
  encre de 2 px et un relief « autocollant » au focus, à la place du fond gris et
  du halo vert. L'en-tête, le menu mobile et le pied de page abandonnent le beige
  translucide flouté pour un aplat crème bordé d'encre. Le bandeau « Mode démo »
  passe en Soleil. Le donut des investissements prend les couleurs de la marque.
  Les exports PDF (liste et relevé mensuel) utilisent Fredoka/Nunito, l'encre et
  le Pomme, à la place de Fraunces/Mulish et des anciens bruns. Les textes verts
  passent en `emerald-700` pour rester lisibles.
- **Pourquoi** : après la refonte, ces détails gardaient l'ancien style (boutons
  vert sapin, champs gris, flous, polices d'avant), ce qui cassait la cohérence de
  la marque.
- **À savoir** : l'invitation à installer l'app affiche désormais le badge
  `favicon.svg`, sans cadre carré autour du rond.

### Nouvelle identité « Pop autocollant » et nouvelle Chloé

- **Ce qui change** : le carnet change de look. Fond crème à petits points,
  texte et contours encre (#22183A), couleur reine Pomme (#2BC07E), titres en
  Fredoka et montants en Nunito, cartes façon autocollant (contour encre +
  ombre pleine décalée), plus aucun dégradé. Chloé est redessinée (version
  vectorielle, avec sa tirelire) : nouveau logo, nouvelles icônes d'app. Elle
  veille sur le tableau de bord (au-dessus du score de santé financière),
  accueille les nouveaux et fait la visite guidée.
- **Pourquoi** : donner aux Carnets une vraie identité commune, reconnaissable
  au premier coup d'œil, avec une couleur vive par carnet.
- **À savoir** : tout passe par les jetons de `src/index.css` (rampes
  `emerald`, `stone`, `slate` remappées ; `emerald-950` vaut l'encre). Sur
  fond Pomme (`emerald-400` à `600`), le texte est **encre** : le blanc n'est
  pas assez contrasté. Texte vert sur fond clair : `emerald-700`. Les halos
  flous décoratifs sont masqués en CSS.

### Grand ménage du code

- **Ce qui change** : suppression du code jamais utilisé (bannière d'essai
  `TrialBanner`, 6 fonctions de statistiques, `APP_NAME`, images du modèle
  Vite, deux captures d'écran ajoutées par erreur à la racine), dépendances
  `clsx` et `react-router-dom` retirées au profit de `react-router`, réellement
  importé et désormais déclaré. Ajout d'une « Carte du code » dans `CLAUDE.md`.
- **Pourquoi** : rendre le dépôt plus lisible — moins de fausses pistes en
  cherchant où vit une fonctionnalité.
- **À savoir** : aucun changement visible pour l'utilisateur. `react-router`
  n'était installé que par ricochet : ne pas le retirer.

### Budget à deux : inviter son ou sa partenaire

- **Ce qui change** : dans les Réglages, « Budget à deux » crée un lien
  d'invitation (7 jours, usage unique) à copier ou envoyer. La personne qui
  l'ouvre — connectée ou après connexion — rejoint le carnet : elle voit et
  modifie les mêmes comptes, dépenses, budgets et objectifs, avec son propre
  compte. Un bandeau rappelle quand on consulte le carnet d'un proche
  (« Revenir au mien »), et chacun peut retirer un membre ou quitter un carnet.
- **Pourquoi** : le budget de couple est la fonction qui départage les apps de
  budget ; on ne pouvait jusqu'ici que noter le « titulaire » d'un compte.
- **À savoir** : dépend de la migration `0022` (dépôt vitrine-carnet). Sans
  elle, tout fonctionne comme avant (lecture des partages en échec → carnet
  personnel). Un seul point décide du carnet ouvert : `BudgetSpaceProvider`
  (`activeOwnerId`) ; les services reçoivent cet identifiant — ne jamais y
  repasser `user.id`, sauf pour ce qui est propre à la personne (abonnement,
  séances de sport, avis). Le lien `/rejoindre/<code>` est capté au chargement
  du module (`src/lib/pendingInvite.ts`), car l'écran de connexion masque les
  routes.

## 2026-12-15

### Méthode des enveloppes : « À répartir » et reprise du mois précédent

- **Ce qui change** : en haut de la page Budgets, une carte « Méthode des enveloppes » indique combien d'argent reste à répartir (revenus du mois − total des enveloppes), ou de combien les enveloppes dépassent les revenus, avec une barre de remplissage. Un bouton « Reprendre les N enveloppes de [mois précédent] » recrée en un geste les enveloppes du mois d'avant qui manquent ce mois-ci.
- **Pourquoi** : étape 3 du plan « Les Carnets 2027 ». Les budgets par catégorie existaient, mais pas le principe des applis de référence : donner un rôle à chaque euro gagné. Et il fallait recréer ses budgets à la main chaque mois.
- **À savoir** : revenus retenus = le plus grand entre les revenus encaissés du mois et les revenus récurrents prévus (sinon, en début de mois, un petit remboursement ferait croire à un énorme dépassement). Les virements internes ne comptent pas. Aucun changement de base : la reprise passe par la création de budget habituelle, qui affiche son propre bandeau en cas d'échec. Logique dans `src/lib/envelopes.ts` (testée). Le partage en couple, qui touche au socle (comptes partagés entre deux personnes, RLS), reste à décider.

## 2026-12-15

### « Le vrai prix de vos séances » : un abonnement sportif divisé par vos séances

- **Ce qui change** : sur la page Abonnements, quand une charge fixe ressemble à un abonnement sportif (salle, fitness, piscine, escalade, yoga…), une carte calcule son coût par séance à partir des séances notées ce mois-ci dans le Carnet de sport, et dit combien elle coûterait avec une séance de plus. Les données d'exemple de la démo gagnent un abonnement « Salle de sport ».
- **Pourquoi** : troisième pont entre les carnets (étape 2 du plan « Les Carnets 2027 ») — le budget motive le sport, et un abonnement qu'on n'utilise pas se voit.
- **À savoir** : lecture seule de la table `workouts` (aucune écriture dans le sport). Si la lecture échoue, la carte ne s'affiche pas plutôt que d'afficher un chiffre faux. Repérage par mots-clés du nom et types de séances comptés dans `src/lib/sessionCost.ts` (testé) : une salle compte musculation, HIIT et « autre », pas la course.

### Nouvelle page « Avis »

- **Ce qui change** : une page `/avis`, accessible par « Donner mon avis » dans le pied de page : nature du retour (problème, idée, j'aime bien, autre), note facultative de 1 à 5, message (brouillon gardé 12 h), e-mail facultatif pour obtenir une réponse. Fonctionne aussi en mode démo (avis anonyme).
- **Pourquoi** : le suivi d'erreurs dit ce qui plante ; seuls les avis disent ce qui manque ou déçoit. Décision : une page par carnet plutôt qu'une seule sur la vitrine, pour qu'on puisse réagir là où on est.
- **À savoir** : les avis vont dans la table partagée `feedback` — **la migration 0021 (dépôt vitrine-carnet) doit être exécutée dans Supabase**, sinon l'envoi échoue avec un message d'erreur (le texte saisi est conservé). Seul le chemin de la page d'origine est enregistré, jamais les paramètres d'URL. `src/lib/feedbackRules.ts` est identique dans les trois carnets : le modifier partout à la fois.


### Une dépense peut arriver toute prête d'un autre carnet

- **Ce qui change** : un lien `/transactions?action=new&titre=…&montant=…&categorie=…&note=…` ouvre le formulaire d'ajout déjà rempli. Le Carnet de recettes s'en sert pour « Courses faites ? Notez-les dans votre budget ». L'adresse est nettoyée aussitôt, et un lien explicite passe avant un ancien brouillon.
- **Pourquoi** : premier pont entre les carnets (étape 2 du plan « Les Carnets 2027 ») — les courses de la semaine deviennent une dépense en deux gestes.
- **À savoir** : rien n'est enregistré sans validation. Les autres carnets ne doivent **jamais** écrire dans `transactions` eux-mêmes : c'est le budget qui ajuste les soldes des comptes, dettes et objectifs. Les valeurs du lien sont filtrées (`src/lib/transactionPrefill.ts` : montant 0–100 000 €, catégories de dépense courantes seulement, textes tronqués).


## 2026-12-14

### « −0,00 € » vraiment corrigé

- **Ce qui change** : nouvelle fonction `formatOutflow` pour afficher une sortie d'argent ; un montant nul s'affiche « 0,00 € ». Elle remplace les cinq endroits où le signe moins était collé à la main devant le montant (tableau de bord, budgets, calendrier).
- **Pourquoi** : la première correction (dans `formatCurrency`) ne suffisait pas — la carte « Charges fixes à venir » ajoutait elle-même un « - » devant le montant. Repéré en regardant la démo.
- **À savoir** : ne plus écrire `` `-${formatCurrency(x)}` `` ; utiliser `formatOutflow(x)`. Couvert par 3 tests.

### On peut enfin essayer le carnet de budget sans compte

- **Ce qui change** : la page d'accueil propose « Explorer un carnet d'exemple, sans compte ». L'application complète s'ouvre alors sur des chiffres d'exemple, avec un bandeau « Mode démo » et la visite guidée. Toute tentative d'enregistrement ouvre une invitation à créer son compte, qui mène directement à l'inscription.
- **Pourquoi** : un visiteur ne voyait qu'un formulaire de connexion, rien du produit. Le budget est le carnet qu'on a le plus de mal à « croire sur parole » ; les concurrents qui proposent une démo en font un argument.
- **À savoir** : en démo, rien ne part vers la base — toutes les fonctions d'écriture du `BudgetContext` sont remplacées en un seul point par l'invitation. Le mode démo vit dans l'onglet (`sessionStorage`) et s'éteint dès qu'une personne est connectée : elle voit toujours ses vraies données.

### Textes nettoyés et en-tête allégé

- **Ce qui change** : plus aucune mention de « Supabase » visible (page d'accueil, confirmation d'inscription, chargement, calendrier, suppression d'une charge). La page d'accueil affiche la mascotte du carnet au lieu d'un cochon générique. Les exemples de titulaires (« Maxime / Chloé ») deviennent « Alex / Sam ». Un montant nul ne s'affiche plus « −0,00 € ». Dans l'en-tête, « Patrimoine & analyse » devient « Analyse » et le bouton « Les Carnets » se réduit à son icône sous 1 536 px, pour que le titre ne soit plus tronqué.
- **Pourquoi** : le nom d'un fournisseur technique n'a rien à faire dans un argument de vente, et les exemples affichaient de vrais prénoms à tous les utilisateurs.
- **À savoir** : `formatCurrency` arrondit à zéro tout montant inférieur à un demi-centime ; couvert par 3 tests.

## 2026-09-04

### Les erreurs rencontrées ne disparaissent plus dans le vide

- **Ce qui change** : les erreurs non rattrapées (plantage de rendu, promesse
  rejetée, erreur globale) sont remontées vers la table `client_errors` du
  socle. L'`ErrorBoundary`, qui écrivait jusqu'ici dans une console que
  personne ne lit, les signale désormais vraiment. La logique anti-inondation est couverte par 7 tests.
- **Pourquoi** : un incident chez un utilisateur n'était connu que s'il prenait
  la peine d'écrire — ou jamais.
- **À savoir** : actif **en production uniquement**. Trois garde-fous : la
  remontée n'échoue jamais bruyamment (un problème de journalisation ne doit
  pas devenir un problème d'application), les doublons et le débit sont
  plafonnés (un composant qui plante en boucle n'enverra qu'**une** erreur),
  et seul le **chemin** de la page est transmis — jamais les paramètres d'URL,
  qui peuvent contenir des jetons. Nécessite la migration `0020`.

### Lint nettoyé et rendu bloquant

- **Ce qui change** : les 5 erreurs de lint sont traitées — la ref de `useFormDraft` n'est plus écrite pendant le rendu, la bannière d'installation lit son état initial, et les trois restaurations de brouillon sont documentées comme exceptions. Le lint passe de « informatif » à **bloquant** en CI :
  une PR qui en réintroduit une ne peut plus être fusionnée.
- **Pourquoi** : ces erreurs `react-hooks` signalaient de vrais motifs fragiles
  (états dérivés stockés inutilement, ref écrite pendant le rendu). Et un lint
  qu'on ignore ne sert à rien.
- **À savoir** : les rares exceptions restantes sont **annotées avec leur
  justification** dans le code — restauration d'un brouillon qui dépend de
  données chargées après coup, et champ éditable qu'on ne peut pas dériver.

### Premiers tests automatisés

- **Ce qui change** : mise en place de Vitest et **19 tests** sur les deux
  logiques les plus sensibles — l'auto-catégorisation des transactions et le
  format d'export CSV. La CI les exécute désormais à chaque PR.
- **Pourquoi** : ce carnet calcule sur l'argent des utilisateurs et n'avait
  aucun test ; une régression silencieuse y serait coûteuse et difficile à
  repérer.
- **À savoir** : les tests verrouillent notamment le format français de
  l'export (séparateur `;`, virgule décimale, protection des libellés
  contenant `;`, guillemets ou sauts de ligne) — un point décimal suffirait à
  ce qu'Excel lise les montants comme du texte.

### Un abonné payant ne peut plus être bloqué par une panne de lecture

- **Ce qui change** : `getSubscription()` distingue désormais **« lecture
  réussie »** de **« lecture en échec »** (au lieu de renvoyer `null` dans les
  deux cas) et réessaie deux fois avant d'abandonner. La décision d'accès passe
  par une fonction pure, `decideEntitlement()`, qui **laisse entrer** quand
  l'abonnement n'a pas pu être lu, et se rabat sur le dernier statut connu
  mémorisé localement.
- **Pourquoi** : une simple coupure réseau suffisait à faire passer un client
  qui paie pour un non-abonné ; l'essai étant terminé, il se retrouvait devant
  l'écran « essai terminé », dehors.
- **À savoir** : principe retenu — **on ne verrouille jamais sur un doute**.
  L'entitlement expose un indicateur `degraded` quand la décision repose sur ce
  repli, pour permettre plus tard un bandeau discret plutôt qu'un mur.

### Intégration continue (CI)

- **Ce qui change** : ajout d'un workflow GitHub Actions qui, sur chaque PR et
  sur `main`, installe les dépendances, passe le lint, (pas encore de tests) et vérifie que le
  build compile. Un second job **refuse toute PR qui touche à `src/` ou
  `supabase/` sans mettre à jour `CHANGELOG.md`**.
- **Pourquoi** : aucun dépôt n'avait de CI — rien n'empêchait de fusionner une
  PR qui casse le build, et la main courante ne tenait que par la discipline.
- **À savoir** : le lint est **non bloquant** pour l'instant (`continue-on-error`),
  car il remonte des erreurs préexistantes. Le rendre bloquant une fois
  celles-ci corrigées, en retirant cette ligne du workflow.

### Mise en place de la main courante

- **Ce qui change** : ajout de ce `CHANGELOG.md` et d'un `CLAUDE.md` qui fixe
  les règles de travail du dépôt (dont l'obligation de tenir ce journal).
- **Pourquoi** : garder une trace précise des décisions, afin qu'une session
  future — sans le contexte de celle qui a fait le changement — sache ce qui a
  déjà été fait et pourquoi.

### Audit technique : ouverture des tickets

- **Ce qui change** : les constats de l'audit sont suivis en issues
  (#25 entitlement, #26 CI, tests absents et lint).
- **À savoir** : ce dépôt n'a **aucun test** alors qu'il calcule sur l'argent des
  utilisateurs (catégorisation, détection d'abonnements, score de santé). Voir le
  tableau de bord
  [vitrine-carnet#10](https://github.com/Lacharrogne/vitrine-carnet/issues/10).

## 2026-09-03

### Vrai README (#24)

- **Ce qui change** : le README d'exemple généré par Vite est remplacé par une
  vraie présentation du carnet (stack, démarrage, fonctionnalités, conventions).

### Retrait de la config de paiement morte (#23)

- **Ce qui change** : suppression de `LEMONSQUEEZY`, `IS_BILLING_CONFIGURED` et
  `buildCheckoutUrl()`, qui n'étaient plus ni importés ni appelés.
- **Pourquoi** : ils portaient un **prix obsolète** (5,99 € au lieu de 3,99 €),
  alors que le checkout est centralisé sur le Hub de la vitrine.
- **À savoir** : la seule source de vérité des prix est `src/config.ts` du dépôt
  vitrine-carnet. Ne pas réintroduire de prix ici.

### L'invite d'installation ne s'affichait pas sur PC (#22)

- **Ce qui change** : `beforeinstallprompt` est capté dès le chargement du
  module (`src/lib/installPrompt.ts`), et non plus dans un `useEffect`.
- **Pourquoi** : sur ordinateur, l'événement se déclenche **avant** le montage
  du composant React — le listener le ratait, et la bannière n'apparaissait
  jamais.

## 2026-09-01

### Dernière boîte native remplacée (#21)

- **Ce qui change** : le dernier `window.alert` (export) devient une fenêtre
  in-app.
- **Pourquoi** : cohérence visuelle ; plus aucune boîte native dans l'app.

### Brouillons automatiques sur tous les formulaires (#18, #19, #20)

- **Ce qui change** : la saisie en cours est sauvegardée automatiquement en
  `localStorage` (expiration 12 h) — d'abord les transactions, puis tous les
  formulaires longs, puis les mini-formulaires.
- **Pourquoi** : sur téléphone, quitter l'app un instant (pour vérifier une
  information) effaçait toute la saisie en cours.
- **À savoir** : hook réutilisable `useFormDraft` ; les formulaires contextuels
  mémorisent l'entité concernée pour se rouvrir au bon endroit.

## 2026-08-30 → 08-31

### Mobile : fin du scroll horizontal et du dézoom (#17)

- **Ce qui change** : `grid-cols-1` appliqué à toutes les grilles mono-colonne.
- **Pourquoi** : une grille sans colonnes définies laisse son contenu déborder ;
  la page devenait plus large que l'écran et le navigateur dézoomait.
- **À savoir** : garde-fou permanent — ne jamais laisser un `grid` nu.

### Mobile : fondu en haut du menu ouvert (#16)

- **Pourquoi** : une bande de bouton apparaissait coupée sous la barre.

## 2026-08-29

### Encoche et barre d'accueil iOS (#15)

- **Ce qui change** : prise en compte des `safe-area` sur l'en-tête et la
  bannière d'installation.

## 2026-08-28

### L'app devient installable (#14)

- **Ce qui change** : icônes 192/512 + maskable, `apple-touch-icon` opaque,
  raccourcis manifest, bannière « Installer l'application ».

## 2026-08-27

### Barre du haut lisible sur mobile (#13)

- **Ce qui change** : le titre affiche « Budget » au lieu de « Carnet de
  budget ».
- **Pourquoi** : le titre complet était tronqué en « Car… ».

### Pages-hub « Gérer » et « Patrimoine & analyse » (#12)

- **Ce qui change** : deux pages de regroupement pour alléger la navigation.

## 2026-08-23

### Pied de page aligné sur la suite (#11)

- **Ce qui change** : icônes de confiance en emoji, identiques aux autres
  carnets.
