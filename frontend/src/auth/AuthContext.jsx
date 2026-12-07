import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as usersApi from '../api/users.js'
import {
  ecrireSession,
  effacerSession,
  lireSession,
  signalerSessionExpiree,
  surSessionExpiree,
} from './session.js'
import { AuthContext } from './contexte.js'

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => lireSession())
  const navigate = useNavigate()

  // 401 reçu par axios, ou JWT périmé détecté par le client STOMP.
  useEffect(
    () =>
      surSessionExpiree(() => {
        setSession(null)
        navigate('/connexion', { replace: true, state: { expiree: true } })
      }),
    [navigate],
  )

  // Le JWT dure 15 min sans refresh : on déconnecte à son expiration.
  useEffect(() => {
    if (!session?.expiresAt) return undefined
    const delai = Math.max(0, session.expiresAt - Date.now())
    const minuteur = setTimeout(signalerSessionExpiree, delai)
    return () => clearTimeout(minuteur)
  }, [session])

  const connecter = useCallback(async (email, motDePasse) => {
    const reponse = await usersApi.connecter({ email, motDePasse })
    const nouvelle = {
      token: reponse.accessToken,
      expiresAt: Date.now() + reponse.expiresIn * 1000,
      utilisateur: reponse.utilisateur,
    }
    ecrireSession(nouvelle)
    setSession(nouvelle)
    return reponse.utilisateur
  }, [])

  const deconnecter = useCallback(async () => {
    try {
      await usersApi.deconnecter()
    } catch {
      // Le JWT reste valide côté back jusqu'à expiration : on le supprime quand même.
    }
    effacerSession()
    setSession(null)
    navigate('/connexion', { replace: true })
  }, [navigate])

  // Met à jour le profil gardé en session (après GET /api/users/{id}).
  const majUtilisateur = useCallback((utilisateur) => {
    setSession((actuelle) => {
      if (!actuelle) return actuelle
      const suivante = { ...actuelle, utilisateur: { ...actuelle.utilisateur, ...utilisateur } }
      ecrireSession(suivante)
      return suivante
    })
  }, [])

  const valeur = useMemo(
    () => ({
      utilisateur: session?.utilisateur ?? null,
      token: session?.token ?? null,
      expiresAt: session?.expiresAt ?? null,
      connecter,
      deconnecter,
      majUtilisateur,
    }),
    [session, connecter, deconnecter, majUtilisateur],
  )

  return <AuthContext.Provider value={valeur}>{children}</AuthContext.Provider>
}
