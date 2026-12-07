import { createContext } from 'react'

// Séparé du Provider pour garder le fast refresh de Vite.
export const AuthContext = createContext(null)
