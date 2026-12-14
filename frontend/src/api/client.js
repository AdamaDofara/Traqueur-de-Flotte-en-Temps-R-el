import axios from 'axios'
import { lireSession, signalerSessionExpiree } from '../auth/session.js'

// Même origine que le front : le proxy Vite redirige /api et /flottes vers le back.
export const api = axios.create({
  headers: { 'Content-Type': 'application/json' },
  timeout: 10000,
})

api.interceptors.request.use((config) => {
  const session = lireSession()
  if (session?.token) {
    config.headers.Authorization = `Bearer ${session.token}`
  }
  return config
})

// Routes où un 401 signifie « mauvais identifiants » et non « session expirée ».
const ROUTES_PUBLIQUES = ['/api/users/connexion', '/api/users/inscription']

api.interceptors.response.use(
  (reponse) => reponse,
  (erreur) => {
    const url = erreur.config?.url ?? ''
    if (erreur.response?.status === 401 && !ROUTES_PUBLIQUES.some((r) => url.startsWith(r))) {
      // JWT de 15 min sans refresh : on déconnecte et AuthContext renvoie vers /connexion.
      signalerSessionExpiree()
    }
    return Promise.reject(erreur)
  },
)

const MESSAGES_PAR_STATUT = {
  400: 'Les informations envoyées sont invalides.',
  401: 'Votre session a expiré. Reconnectez-vous.',
  403: 'Accès refusé.',
  404: 'Ressource introuvable.',
  409: 'Cette ressource existe déjà.',
  500: 'Le serveur a rencontré une erreur.',
}

// Message lisible à partir d'une erreur axios. Le back renvoie { erreur } pour les
// erreurs utilisateur, et parfois { message } pour les ResponseStatusException.
export function messageErreur(erreur, defaut = 'Une erreur est survenue.') {
  const data = erreur?.response?.data
  if (data && typeof data === 'object') {
    if (typeof data.erreur === 'string' && data.erreur) return data.erreur
    if (typeof data.message === 'string' && data.message) return data.message
  }
  if (!erreur?.response) return 'Serveur injoignable. Vérifiez votre connexion.'
  return MESSAGES_PAR_STATUT[erreur.response.status] ?? defaut
}

/** Champ du corps en cause ({ erreur, champ }), ou null si l'erreur n'en désigne aucun. */
export function champErreur(erreur) {
  const champ = erreur?.response?.data?.champ
  return typeof champ === 'string' && champ ? champ : null
}

export function statutErreur(erreur) {
  return erreur?.response?.status ?? null
}
