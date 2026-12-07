import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import AlertTakeover from '../components/AlertTakeover.jsx'
import BottomNav from '../components/BottomNav.jsx'
import Icon from '../components/Icon.jsx'
import { formaterCoordonnees, formaterHeure } from '../utils/format.js'
import CarteConducteur from './CarteConducteur.jsx'
import { useEspaceConducteur } from './contexte.js'
import EspaceConducteurProvider from './EspaceConducteurProvider.jsx'
import styles from './ConducteurLayout.module.css'

const DUREE_MESSAGE_RETOUR_MS = 6000

function Espace() {
  const { vehicule, zone, position, trajet, horsZone, vitesse, alerte, alerteActive, status } =
    useEspaceConducteur()

  // Alerte dont le conducteur a cliqué « J'ai compris » : elle reste en bandeau.
  const [alerteVueId, setAlerteVueId] = useState(null)
  const takeoverOuvert = !!alerteActive && alerteActive.alerteId !== alerteVueId

  // Retour en zone : message bref, une seule fois par alerte.
  const [retourMasqueId, setRetourMasqueId] = useState(null)
  const idRetour = alerte?.type === 'CLOTUREE' ? alerte.alerteId : null
  const retourAffiche = idRetour != null && idRetour !== retourMasqueId
  useEffect(() => {
    if (idRetour == null) return undefined
    const minuteur = setTimeout(() => setRetourMasqueId(idRetour), DUREE_MESSAGE_RETOUR_MS)
    return () => clearTimeout(minuteur)
  }, [idRetour])

  const items = [
    { to: '/conducteur', libelle: 'Accueil', icone: 'accueil', end: true },
    { to: '/conducteur/alertes', libelle: 'Alertes', icone: 'cloche', pastille: !!alerteActive },
    { to: '/conducteur/profil', libelle: 'Profil', icone: 'profil' },
  ]

  return (
    <div className={styles.page}>
      <div className={styles.bandeaux}>
        {status === 'reconnexion' && (
          <div className={styles.horsLigne} role="status">
            <Icon nom="horsLigne" taille={20} />
            <span>Connexion temps réel perdue. Reconnexion en cours…</span>
          </div>
        )}
        {alerteActive && !takeoverOuvert && (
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

      <BottomNav items={items} />

      {takeoverOuvert && (
        <AlertTakeover
          alerte={{ ...alerteActive, vitesseKmh: vitesse }}
          onCompris={() => setAlerteVueId(alerteActive.alerteId)}
        >
          {vehicule && (
            <div className={styles.carteAlerte}>
              <CarteConducteur
                vehicule={vehicule}
                zone={zone}
                position={position ?? alerteActive}
                trajet={trajet}
                horsZone={horsZone}
                hauteur={260}
              />
              <p className={styles.legendeCarte}>
                <span className="mono">
                  {formaterCoordonnees(
                    (position ?? alerteActive).latitude,
                    (position ?? alerteActive).longitude,
                  )}
                </span>
                <span>mis à jour {formaterHeure(position?.recueA ?? alerteActive.horodatage)}</span>
              </p>
            </div>
          )}
        </AlertTakeover>
      )}
    </div>
  )
}

/** Espace conducteur, au format mobile, avec la barre d'onglets Accueil / Alertes / Profil. */
export default function ConducteurLayout() {
  return (
    <EspaceConducteurProvider>
      <Espace />
    </EspaceConducteurProvider>
  )
}
