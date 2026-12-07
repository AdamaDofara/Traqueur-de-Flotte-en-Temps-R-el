import { Navigate, Route, Routes } from 'react-router-dom'
import RequireRole from './auth/RequireRole.jsx'
import { ROLES, espaceDuRole } from './auth/roles.js'
import { useAuth } from './auth/useAuth.js'
import ConducteurLayout from './conducteur/ConducteurLayout.jsx'
import AccueilConducteur from './conducteur/pages/AccueilConducteur.jsx'
import AlertesConducteur from './conducteur/pages/AlertesConducteur.jsx'
import ProfilConducteur from './conducteur/pages/ProfilConducteur.jsx'
import Connexion from './pages/Connexion.jsx'
import EspaceAVenir from './pages/EspaceAVenir.jsx'
import Inscription from './pages/Inscription.jsx'

function RedirectionAccueil() {
  const { utilisateur } = useAuth()
  return <Navigate to={utilisateur ? espaceDuRole(utilisateur.role) : '/connexion'} replace />
}

export default function App() {
  return (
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
  )
}
