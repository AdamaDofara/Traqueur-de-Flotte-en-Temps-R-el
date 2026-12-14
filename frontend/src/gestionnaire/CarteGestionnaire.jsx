import { useEffect, useState } from 'react'
import { Link, useOutletContext, useParams, useSearchParams } from 'react-router-dom'
import { lireDateUtc } from '../api/alertes.js'
import { messageErreur } from '../api/client.js'
import { getFlotte, getPositionsFlotte } from '../api/flottes.js'
import FleetMap from '../components/FleetMap.jsx'
import { Chargement, ErreurBloc } from '../components/ui/Etats.jsx'
import PastilleTempsReel from '../conducteur/PastilleTempsReel.jsx'
import { useFleetSocket } from '../realtime/useFleetSocket.js'
import { estHorsZone } from '../utils/geo.js'
import styles from './CarteGestionnaire.module.css'

const formatGps = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 5 })
const formatHeure = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'short',
  timeStyle: 'medium',
})

export default function CarteGestionnaire() {
  const { flotteId } = useParams()
  const id = Number(flotteId)

  if (!Number.isSafeInteger(id) || id <= 0) {
    return (
      <main className={styles.page}>
        <ErreurBloc titre="Identifiant de flotte invalide" />
      </main>
    )
  }

  return <ChargementFlotte key={id} id={id} />
}

function ChargementFlotte({ id }) {
  const [tentative, setTentative] = useState(0)
  const [resultat, setResultat] = useState(null)

  useEffect(() => {
    let enCours = true

    // REST fournit la flotte et les dernières positions enregistrées.
    Promise.all([getFlotte(id), getPositionsFlotte(id)]).then(
      ([flotte, positions]) => {
        if (enCours) setResultat({ tentative, flotte, positions })
      },
      (erreur) => {
        if (enCours) {
          setResultat({
            tentative,
            erreur: messageErreur(erreur, 'Impossible de charger cette flotte.'),
          })
        }
      },
    )

    return () => { enCours = false }
  }, [id, tentative])

  return (
    <main className={styles.page}>
      {resultat?.tentative !== tentative ? (
        <Chargement texte="Chargement de la flotte…" />
      ) : resultat.erreur ? (
        <ErreurBloc
          message={resultat.erreur}
          onReessayer={() => setTentative((valeur) => valeur + 1)}
        />
      ) : (
        <SuiviFlotte flotte={resultat.flotte} positionsInitiales={resultat.positions} />
      )}
    </main>
  )
}

function SuiviFlotte({ flotte, positionsInitiales }) {
  const [suivreId, setSuivreId] = useState(null)
  const [recherche, setRecherche] = useState('')
  const [masques, setMasques] = useState([])
  const [notifMasquee, setNotifMasquee] = useState(null)
  const [params, setParams] = useSearchParams()
  const { alertes } = useOutletContext()
  const historique = alertes?.find((alerte) => Number(alerte.flotteId) === flotte.id &&
    String(alerte.id) === params.get('alerte') &&
    Number.isFinite(alerte.latitudeSortie) && Number.isFinite(alerte.longitudeSortie))
  const zone = flotte.centreLatitude != null && flotte.centreLongitude != null
    && flotte.rayonMetres > 0
    ? {
      latitude: flotte.centreLatitude,
      longitude: flotte.centreLongitude,
      rayonMetres: flotte.rayonMetres,
    }
    : null

  const vehicules = flotte.vehicules ?? []
  // Le hook existant ouvre les abonnements STOMP pour la flotte affichée.
  const { positions, trajets, alerts, status } = useFleetSocket(flotte.id, {
    positionsInitiales,
    zone,
    vehicules: vehicules.map((vehicule) => ({
      ...vehicule,
      position: positionsInitiales.find((point) => point.vehiculeId === vehicule.id),
    })),
  })

  const lignes = vehicules.map((vehicule) => {
    const point = positions.get(vehicule.id)
    return { vehicule, point, horsZone: point ? estHorsZone(point, zone) : null }
  })
  const marqueurs = lignes.flatMap(({ vehicule, point, horsZone }) => point && !masques.includes(vehicule.id) ? [{
    id: vehicule.id,
    latitude: point.latitude,
    longitude: point.longitude,
    libelle: vehicule.immatriculation,
    horsZone,
  }] : [])
  const marquesCarte = historique ? [...marqueurs, {
    id: 'sortie', latitude: historique.latitudeSortie, longitude: historique.longitudeSortie,
    libelle: 'Position de sortie', horsZone: true,
  }] : marqueurs
  const notification = alerts.find((alerte) => alerte.type === 'OUVERTE')
  const filtre = recherche.trim().toLocaleLowerCase('fr')
  const visibles = lignes.filter(({ vehicule }) => [
    vehicule.immatriculation, vehicule.conducteurPrenom, vehicule.conducteurNom,
  ].filter(Boolean).join(' ').toLocaleLowerCase('fr').includes(filtre))
  const selection = lignes.find(({ vehicule }) => vehicule.id === suivreId)
  const datePosition = lireDateUtc(selection?.point?.recueA)

  return (
    <>
      <header className={styles.entete}>
        <div>
          <p>{flotte.nom}</p>
          <h1>Carte en direct</h1>
        </div>
        <PastilleTempsReel status={status} />
      </header>

      <div className={styles.suivi}>
        <section className={styles.vehicules}>
          <div className={styles.ligneEntete}>
            <h2>Véhicules</h2>
            <button type="button" onClick={() => { setMasques([]); setRecherche('') }}>Tout afficher</button>
          </div>
          <input type="search" className={styles.recherche} aria-label="Rechercher un véhicule"
            placeholder="Immatriculation, conducteur…" value={recherche}
            onChange={(event) => setRecherche(event.target.value)} />
          <p>Cochez les véhicules à afficher sur la carte.</p>
          {lignes.length === 0 && <p>Aucun véhicule dans cette flotte.</p>}
          <ul>
            {visibles.map(({ vehicule, point, horsZone }) => (
              <li key={vehicule.id}>
                <label className={styles.visibilite}>
                  <input type="checkbox" checked={!masques.includes(vehicule.id)}
                    onChange={(event) => {
                      const afficher = event.target.checked
                      setMasques((ids) => afficher ? ids.filter((id) => id !== vehicule.id) : [...ids, vehicule.id])
                    }} />
                  Afficher {vehicule.immatriculation}
                </label>
                <button
                  className={styles.choixVehicule}
                  type="button"
                  aria-pressed={suivreId === vehicule.id}
                  onClick={() => setSuivreId((actuel) => actuel === vehicule.id ? null : vehicule.id)}
                >
                  {vehicule.immatriculation}
                </button>
                <span>{[vehicule.conducteurPrenom, vehicule.conducteurNom].filter(Boolean).join(' ') || 'Aucun conducteur'}</span>
                <span>
                  {!point ? 'Position inconnue'
                    : horsZone == null ? 'Aucune zone définie'
                    : horsZone ? 'Hors zone' : 'Dans la zone'}
                </span>
              </li>
            ))}
          </ul>
          {selection && (
            <section className={styles.details} aria-label="Dernière position du véhicule sélectionné">
              <h3>{selection.vehicule.immatriculation}</h3>
              {selection.point ? (
                <dl>
                  <dt>Latitude</dt>
                  <dd>{formatGps.format(selection.point.latitude)}</dd>
                  <dt>Longitude</dt>
                  <dd>{formatGps.format(selection.point.longitude)}</dd>
                  <dt>Dernière position reçue</dt>
                  <dd>{datePosition ? formatHeure.format(datePosition) : 'Heure indisponible'}</dd>
                </dl>
              ) : <p>En attente d’une première position.</p>}
              <Link to={`/gestion/vehicules/${flotte.id}?vehicule=${selection.vehicule.id}`}>Voir la fiche du véhicule</Link>
              <button type="button" className={styles.choixVehicule} onClick={() => setSuivreId(null)}>
                Arrêter le suivi
              </button>
            </section>
          )}
        </section>
        <FleetMap
          zone={zone}
          vehicules={marquesCarte}
          trajets={new Map([...trajets].filter(([id]) => !masques.includes(id)))}
          suivreId={historique ? 'sortie' : suivreId}
          hauteur={560}
          legende
          readOnly
        >
          {historique && <button className={styles.alerteCarte} type="button" onClick={() => setParams({})}>Position de sortie · fermer</button>}
          {notification && notification.alerteId !== notifMasquee && (
            <section className={styles.alerteCarte} aria-label="Alerte de sortie">
              <strong>{notification.titre ?? 'Sortie de zone'}</strong>
              <p>{notification.message}</p>
              <div className={styles.ligneEntete}>
                <button type="button" onClick={() => {
                  setParams({})
                  setMasques((ids) => ids.filter((id) => id !== notification.vehiculeId))
                  setSuivreId(notification.vehiculeId)
                }}>Localiser</button>
                <Link to={`/gestion/alertes/${flotte.id}`}>Journal des alertes</Link>
                <button type="button" onClick={() => setNotifMasquee(notification.alerteId)}>Fermer</button>
              </div>
            </section>
          )}
        </FleetMap>
      </div>
    </>
  )
}



