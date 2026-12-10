import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import AlertTakeover from '../components/AlertTakeover.jsx'
import ConducteurNav from '../components/ConducteurNav.jsx'
import Icon from '../components/Icon.jsx'
import { useEspaceConducteur } from './contexte.js'
import EspaceConducteurProvider from './EspaceConducteurProvider.jsx'
import styles from './ConducteurLayout.module.css'

const DUREE_MESSAGE_RETOUR_MS = 6000

function pageActive(chemin) {
  if (chemin.startsWith('/conducteur/alertes')) return 'alertes'
  if (chemin.startsWith('/conducteur/profil')) return 'profil'
  return 'accueil'
}

function Espace() {
  const { pathname } = useLocation()
  const { alertes, vitesse, alerte, alerteActive, status } = useEspaceConducteur()

  // Alerte dont le conducteur a cliqué « J'ai compris » : elle reste en bandeau.
  const [alerteVueId, setAlerteVueId] = useState(null)
  const fenetreOuverte = !!alerteActive && alerteActive.alerteId !== alerteVueId

  // Retour en zone : message bref, une seule fois par alerte.
  const [retourMasqueId, setRetourMasqueId] = useState(null)
  const idRetour = alerte?.type === 'CLOTUREE' ? alerte.alerteId : null
  const retourAffiche = idRetour != null && idRetour !== retourMasqueId
  useEffect(() => {
    if (idRetour == null) return undefined
    const minuteur = setTimeout(() => setRetourMasqueId(idRetour), DUREE_MESSAGE_RETOUR_MS)
    return () => clearTimeout(minuteur)
  }, [idRetour])

  // Alertes en cours : celles de l'historique sans retour, plus celle reçue en direct si elle est nouvelle.
  const ouvertes = new Set(alertes.filter((a) => !a.horodatageEntree).map((a) => a.id))
  if (alerteActive) ouvertes.add(alerteActive.alerteId)
  if (alerte?.type === 'CLOTUREE') ouvertes.delete(alerte.alerteId)

  return (
    <div className={styles.page}>
      <ConducteurNav active={pageActive(pathname)} alertesEnCours={ouvertes.size} />

      <div className={styles.principal}>
        <div className={styles.bandeaux}>
          {status === 'reconnexion' && (
            <div className={styles.horsLigne} role="status">
              <Icon nom="horsLigne" taille={20} />
              <span>
                <strong>Connexion temps réel perdue.</strong> Reconnexion automatique en cours…
              </span>
            </div>
          )}
          {alerteActive && !fenetreOuverte && (
            <AlertTakeover alerte={alerteActive} reduit vibrer={false} onAgrandir={() => setAlerteVueId(null)} />
          )}
          {retourAffiche && !alerteActive && (
            <div className={styles.retour} role="status">
              <Icon nom="valide" taille={20} />
              <span>Vous êtes de retour dans la zone autorisée.</span>
            </div>
          )}
        </div>

        <main className={styles.contenu}>
          <Outlet />
        </main>
      </div>

      {fenetreOuverte && (
        <AlertTakeover
          alerte={{ ...alerteActive, vitesseKmh: vitesse }}
          onCompris={() => setAlerteVueId(alerteActive.alerteId)}
        />
      )}
    </div>
  )
}

/** Espace conducteur (PC) : menu latéral vert d'eau + contenu fluide. */
export default function ConducteurLayout() {
  return (
    <EspaceConducteurProvider>
      <Espace />
    </EspaceConducteurProvider>
  )
}
