/** Que faire après un enregistrement refusé : on n'accuse la connexion que si c'est elle. */
export function saveAdvice(error: unknown): string {
  const { code = '', message = '' } = (error ?? {}) as { code?: unknown; message?: unknown }
  const text = String(message)
  if (/failed to fetch|networkerror|load failed|network request|fetch failed/i.test(text)) {
    return 'Vérifiez votre connexion et réessayez dans un instant.'
  }
  if (/^(42703|PGRST204)$/.test(String(code)) && /frequency|first_due_date/.test(text)) {
    return 'Seules les charges mensuelles peuvent être enregistrées pour le moment.'
  }
  // Refus de la migration 0038.
  if (text.includes('compte_sous_zero')) return 'Un compte d’épargne ou d’espèces ne peut pas passer sous zéro.'
  if (text.includes('epargne_rendue')) {
    return 'Cet argent a déjà été repris de l’objectif ou de la dépense à prévoir : supprimez d’abord le mouvement « Retour d’épargne ».'
  }
  if (text.includes('epargne_close')) {
    return 'L’objectif ou la dépense à prévoir a été supprimé et l’argent rendu : changer ce mouvement fausserait vos comptes.'
  }
  if (/^(PGRST30\d|42501|401)$/.test(String(code)) || /jwt/i.test(text)) {
    return 'Votre session a expiré : rechargez la page, reconnectez-vous puis réessayez.'
  }
  if (/^2[23]/.test(String(code))) {
    return "Une des valeurs n'est pas acceptée : vérifiez les nombres saisis."
  }
  return 'Réessayez dans un instant.'
}
