import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { espaceDuRole } from './roles.js'
import { useAuth } from './useAuth.js'

/**
 * Protège un espace : non connecté → /connexion ; mauvais rôle → son propre espace.
 * S'utilise comme élément de route parent (Outlet) ou autour d'enfants.
 */
export default function RequireRole({ role, children }) {
  const { utilisateur } = useAuth()
  const location = useLocation()

  if (!utilisateur) {
    return <Navigate to="/connexion" replace state={{ depuis: location.pathname }} />
  }
  if (utilisateur.role !== role) {
    return <Navigate to={espaceDuRole(utilisateur.role)} replace />
  }
  return children ?? <Outlet />
}
