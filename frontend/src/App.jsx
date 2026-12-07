import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import RequireRole from './auth/RequireRole.jsx'
import { ROLES, espaceDuRole } from './auth/roles.js'
import { useAuth } from './auth/useAuth.js'
import { Chargement } from './components/ui/Etats.jsx'
import Connexion from './pages/Connexion.jsx'
import EspaceAVenir from './pages/EspaceAVenir.jsx'
import Inscription from './pages/Inscription.jsx'

// Espace conducteur chargé à la demande : Leaflet et STOMP ne sont téléchargés que par les conducteurs.
const ConducteurLayout = lazy(() => import('./conducteur/ConducteurLayout.jsx'))
const AccueilConducteur = lazy(() => import('./conducteur/pages/AccueilConducteur.jsx'))
const AlertesConducteur = lazy(() => import('./conducteur/pages/AlertesConducteur.jsx'))
const ProfilConducteur = lazy(() => import('./conducteur/pages/ProfilConducteur.jsx'))

function RedirectionAccueil() {
  const { utilisateur } = useAuth()
  return <Navigate to={utilisateur ? espaceDuRole(utilisateur.role) : '/connexion'} replace />
}

export default function App() {
  return (
    <Suspense fallback={<Chargement />}>
      <Routes>
        <Route path="/" element={<RedirectionAccueil />} />
        <Route path="/connexion" element={<Connexion />} />
        <Route path="/inscription" element={<Inscription />} />

        <Route element={<RequireRole role={ROLES.CONDUCTEUR} />}>
          <Route path="/conducteur" element={<ConducteurLayout />}>
            <Route index element={<AccueilConducteur />} />
            <Route path="alertes" element={<AlertesConducteur />} />
            <Route path="profil" element={<ProfilConducteur />} />
            <Route path="*" element={<Navigate to="/conducteur" replace />} />
          </Route>
        </Route>
        <Route element={<RequireRole role={ROLES.GESTIONNAIRE} />}>
          <Route path="/gestion/*" element={<EspaceAVenir titre="Espace gestionnaire" />} />
        </Route>
        <Route element={<RequireRole role={ROLES.ADMINISTRATEUR} />}>
          <Route path="/admin/*" element={<EspaceAVenir titre="Espace administrateur" />} />
        </Route>

        <Route path="*" element={<RedirectionAccueil />} />
      </Routes>
    </Suspense>
  )
}
