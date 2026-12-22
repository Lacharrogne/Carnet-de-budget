/** Que faire après un enregistrement refusé : on n'accuse la connexion que si c'est elle. */
export function saveAdvice(error: unknown): string {
  const { code = '', message = '' } = (error ?? {}) as { code?: unknown; message?: unknown }
  const text = String(message)
  if (/failed to fetch|networkerror|load failed|network request|fetch failed/i.test(text)) {
    return 'Vérifiez votre connexion et réessayez dans un instant.'
  }
  if (/^(PGRST30\d|42501|401)$/.test(String(code)) || /jwt/i.test(text)) {
    return 'Votre session a expiré : rechargez la page, reconnectez-vous puis réessayez.'
  }
  if (/^2[23]/.test(String(code))) {
    return "Une des valeurs n'est pas acceptée : vérifiez les nombres saisis."
  }
  return 'Réessayez dans un instant.'
}
