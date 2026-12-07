import { Navigate, Route, Routes } from 'react-router-dom'
import RequireRole from './auth/RequireRole.jsx'
import { ROLES, espaceDuRole } from './auth/roles.js'
import { useAuth } from './auth/useAuth.js'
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
        <Route path="/conducteur/*" element={<EspaceAVenir titre="Espace conducteur" />} />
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
