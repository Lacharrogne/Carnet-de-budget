/** Supabase rend au plus 1 000 lignes par lecture, sans prévenir qu'il en reste. */
export const PAGE_SIZE = 1000

type Page<Row> = PromiseLike<{ data: Row[] | null; error: unknown }>

/**
 * Lit une liste en entier, page après page. `readPage` doit trier sur une
 * colonne unique en dernier (`id`), sinon une ligne peut sauter entre deux
 * pages. Une page ratée fait tout échouer : une liste incomplète passerait pour
 * une liste complète.
 */
export async function readAllRows<Row>(
  readPage: (from: number, to: number) => Page<Row>,
): Promise<Row[]> {
  const rows: Row[] = []
  const seen = new Set<unknown>()

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await readPage(from, from + PAGE_SIZE - 1)
    if (error) throw error

    for (const row of data ?? []) {
      // Une ligne ajoutée pendant la lecture décale les pages : pas de doublon.
      const id = (row as { id?: unknown }).id
      if (id !== undefined && seen.has(id)) continue
      seen.add(id)
      rows.push(row)
    }

    if ((data ?? []).length < PAGE_SIZE) return rows
  }
}
