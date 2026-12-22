import { useCallback, useRef, useState } from 'react'

/**
 * Enregistrement depuis un formulaire : attend la réponse, bloque le double
 * envoi, et rend `false` quand il faut laisser le formulaire ouvert (échec,
 * expliqué par `onProblem`, ou envoi déjà en cours).
 */
export function useSaving() {
  const locked = useRef(false)
  const [isSaving, setIsSaving] = useState(false)

  const save = useCallback(
    async (action: () => Promise<string>, onProblem: (message: string) => void) => {
      if (locked.current) return false
      locked.current = true
      setIsSaving(true)
      try {
        const problem = await action()
        if (problem) onProblem(problem)
        return !problem
      } finally {
        locked.current = false
        setIsSaving(false)
      }
    },
    [],
  )

  return { isSaving, save }
}
