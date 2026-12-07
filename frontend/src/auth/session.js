// Session stockée dans le localStorage : { token, expiresAt, utilisateur }.
// Ce module ne dépend pas de React pour pouvoir être lu par l'intercepteur axios
// et par le client STOMP.

const CLE = 'traqueur.session'

export function lireSession() {
  try {
    const session = JSON.parse(localStorage.getItem(CLE) ?? 'null')
    if (!session?.token || !session?.utilisateur) return null
    if (session.expiresAt && session.expiresAt <= Date.now()) {
      localStorage.removeItem(CLE)
      return null
    }
    return session
  } catch {
    return null
  }
}

export function ecrireSession(session) {
  localStorage.setItem(CLE, JSON.stringify(session))
}

export function effacerSession() {
  localStorage.removeItem(CLE)
}

export function tokenExpire(session = lireSession()) {
  return !session || (session.expiresAt != null && session.expiresAt <= Date.now())
}

// Notification « session expirée » (401 ou JWT périmé), écoutée par AuthContext.
const ecouteurs = new Set()

export function surSessionExpiree(ecouteur) {
  ecouteurs.add(ecouteur)
  return () => ecouteurs.delete(ecouteur)
}

export function signalerSessionExpiree() {
  effacerSession()
  ecouteurs.forEach((ecouteur) => ecouteur())
}
