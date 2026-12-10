import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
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
  const { positions, trajets, status } = useFleetSocket(flotte.id, {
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
  const marqueurs = lignes.flatMap(({ vehicule, point, horsZone }) => point ? [{
    id: vehicule.id,
    latitude: point.latitude,
    longitude: point.longitude,
    libelle: vehicule.immatriculation,
    horsZone,
  }] : [])
  const selection = lignes.find(({ vehicule }) => vehicule.id === suivreId)
  const datePosition = lireDateUtc(selection?.point?.recueA)

  return (
    <>
      <header className={styles.entete}>
        <div>
          <h1>Carte en direct</h1>
          <p>{flotte.nom}</p>
        </div>
        <PastilleTempsReel status={status} />
      </header>

      <div className={styles.suivi}>
        <section className={styles.vehicules}>
          <h2>Véhicules</h2>
          {lignes.length === 0 && <p>Aucun véhicule dans cette flotte.</p>}
          <ul>
            {lignes.map(({ vehicule, point, horsZone }) => (
              <li key={vehicule.id}>
                <button
                  className={styles.choixVehicule}
                  type="button"
                  aria-pressed={suivreId === vehicule.id}
                  onClick={() => setSuivreId((actuel) => actuel === vehicule.id ? null : vehicule.id)}
                >
                  {vehicule.immatriculation}
                </button>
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
              <button type="button" className={styles.choixVehicule} onClick={() => setSuivreId(null)}>
                Arrêter le suivi
              </button>
            </section>
          )}
        </section>
        <FleetMap
          zone={zone}
          vehicules={marqueurs}
          trajets={trajets}
          suivreId={suivreId}
          hauteur={560}
          legende
          readOnly
        />
      </div>
    </>
  )
}


