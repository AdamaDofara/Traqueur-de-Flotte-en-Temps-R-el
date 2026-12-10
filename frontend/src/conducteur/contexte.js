import { createContext, useContext } from 'react'

export const EspaceConducteurContext = createContext(null)

/** Données partagées par les pages de l'espace conducteur (voir EspaceConducteurProvider). */
export function useEspaceConducteur() {
  const contexte = useContext(EspaceConducteurContext)
  if (!contexte) throw new Error('useEspaceConducteur doit être utilisé dans <EspaceConducteurProvider>.')
  return contexte
}
