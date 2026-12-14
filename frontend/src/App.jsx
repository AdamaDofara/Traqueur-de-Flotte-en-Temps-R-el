import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import RequireRole from './auth/RequireRole.jsx'
import { ROLES, espaceDuRole } from './auth/roles.js'
import { useAuth } from './auth/useAuth.js'
import { Chargement } from './components/ui/Etats.jsx'
import Connexion from './pages/Connexion.jsx'
import Inscription from './pages/Inscription.jsx'
import AdminLayout from './admin/AdminLayout.jsx'
import { AlertesAdmin, CarteAdmin, SupervisionAdmin, UtilisateursAdmin } from './admin/AdminPages.jsx'

const ConducteurLayout = lazy(() => import('./conducteur/ConducteurLayout.jsx'))
const AccueilConducteur = lazy(() => import('./conducteur/pages/AccueilConducteur.jsx'))
const AlertesConducteur = lazy(() => import('./conducteur/pages/AlertesConducteur.jsx'))
const ProfilConducteur = lazy(() => import('./conducteur/pages/ProfilConducteur.jsx'))
const ProfilGestionnaire = lazy(() => import('./gestionnaire/ProfilGestionnaire.jsx'))
const GestionnaireLayout = lazy(() => import('./gestionnaire/GestionnaireLayout.jsx'))
const TableauDeBordGestionnaire = lazy(
  () => import('./gestionnaire/TableauDeBordGestionnaire.jsx'),
)

const SuiviFlotteGestionnaire = lazy(() => import('./gestionnaire/SuiviFlotteGestionnaire.jsx'))

const CarteGestionnaire = lazy(() => import('./gestionnaire/CarteGestionnaire.jsx'))

const JournalAlertesGestionnaire = lazy(() => import('./gestionnaire/JournalAlertesGestionnaire.jsx'))

const VehiculesGestionnaire = lazy(() => import('./gestionnaire/VehiculesGestionnaire.jsx'))

const EditionFlotteGestionnaire = lazy(() => import('./gestionnaire/EditionFlotteGestionnaire.jsx'))

const ConducteursGestionnaire = lazy(() => import('./gestionnaire/ConducteursGestionnaire.jsx'))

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
          <Route path="/gestion" element={<GestionnaireLayout />}>
            <Route index element={<TableauDeBordGestionnaire />} />
            <Route path="profil" element={<ProfilGestionnaire />} />
            <Route path="conducteurs" element={<ConducteursGestionnaire />} />
            <Route path="flottes/nouvelle" element={<EditionFlotteGestionnaire />} />
            <Route path="flottes/:flotteId" element={<SuiviFlotteGestionnaire />} />
            <Route path="flottes/:flotteId/modifier" element={<EditionFlotteGestionnaire />} />
            <Route path="carte/:flotteId" element={<CarteGestionnaire />} />
            <Route path="vehicules/:flotteId" element={<VehiculesGestionnaire />} />
            <Route path="alertes" element={<JournalAlertesGestionnaire />} />
            <Route path="alertes/:flotteId" element={<JournalAlertesGestionnaire />} />
            <Route path="*" element={<Navigate to="/gestion" replace />} />
          </Route>
        </Route>

        <Route element={<RequireRole role={ROLES.ADMINISTRATEUR} />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<SupervisionAdmin />} />
            <Route path="carte" element={<CarteAdmin />} />
            <Route path="alertes" element={<AlertesAdmin />} />
            <Route path="utilisateurs" element={<UtilisateursAdmin />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Route>
        </Route>

        <Route path="*" element={<RedirectionAccueil />} />
      </Routes>
    </Suspense>
  )
}



