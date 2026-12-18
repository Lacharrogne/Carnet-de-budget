/**
 * Date « AAAA-MM-JJ » en heure locale. Ne jamais utiliser
 * `toISOString().slice(0, 10)` : il passe en UTC et donne la veille entre
 * minuit et 1 h ou 2 h du matin en France.
 */
export function localDateKey(date: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
