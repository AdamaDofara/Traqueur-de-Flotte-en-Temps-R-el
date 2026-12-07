import { useContext } from 'react'
import { AuthContext } from './contexte.js'

export function useAuth() {
  const contexte = useContext(AuthContext)
  if (!contexte) throw new Error('useAuth doit être utilisé dans <AuthProvider>.')
  return contexte
}
