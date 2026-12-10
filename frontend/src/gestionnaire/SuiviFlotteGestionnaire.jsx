import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getAlertesFlotte, lireDateUtc } from '../api/alertes.js'
import { messageErreur } from '../api/client.js'
import { getFlotte, getPositionsFlotte } from '../api/flottes.js'
import FleetMap from '../components/FleetMap.jsx'
import { Chargement, ErreurBloc } from '../components/ui/Etats.jsx'
import { useFleetSocket } from '../realtime/useFleetSocket.js'
import { estHorsZone, zoneDepuis } from '../utils/geo.js'
import styles from './TableauDeBordGestionnaire.module.css'

const formatDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
const formatNombre = new Intl.NumberFormat('fr-FR')

export default function SuiviFlotteGestionnaire() {
  const id = Number(useParams().flotteId)
  return (
    <main className={styles.page}>
      {Number.isSafeInteger(id) && id > 0
        ? <ChargementSuivi key={id} id={id} />
        : <ErreurBloc titre="Identifiant de flotte invalide" />}
    </main>
  )
}

function ChargementSuivi({ id }) {
  const [resultat, setResultat] = useState(null)
  const [tentative, setTentative] = useState(0)

  useEffect(() => {
    let actif = true
    Promise.all([getFlotte(id), getPositionsFlotte(id)]).then(
      ([flotte, positions]) => { if (actif) setResultat({ flotte, positions }) },
      (erreur) => { if (actif) setResultat({ erreur: messageErreur(erreur) }) },
    )
    return () => { actif = false }
  }, [id, tentative])

  if (!resultat) return <Chargement texte="Chargement de la flotte…" />
  if (resultat.erreur) return (
    <ErreurBloc message={resultat.erreur} onReessayer={() => {
      setResultat(null)
      setTentative((valeur) => valeur + 1)
    }} />
  )
  return <Apercu flotte={resultat.flotte} positionsInitiales={resultat.positions} />
}

function Apercu({ flotte, positionsInitiales }) {
  const zone = zoneDepuis(flotte)
  const vehicules = flotte.vehicules ?? []
  const { positions, alerts, status } = useFleetSocket(flotte.id, {
    zone,
    positionsInitiales,
    vehicules: vehicules.map((vehicule) => ({
      ...vehicule,
      position: positionsInitiales.find((point) => point.vehiculeId === vehicule.id),
    })),
  })
  const marqueurs = vehicules.flatMap((vehicule) => {
    const point = positions.get(vehicule.id)
    return point ? [{
      id: vehicule.id,
      libelle: vehicule.immatriculation,
      latitude: point.latitude,
      longitude: point.longitude,
      horsZone: estHorsZone(point, zone),
    }] : []
  })
  const horsZone = marqueurs.filter((point) => point.horsZone).length
  const derniereNotification = alerts[0]

  return (
    <>
      <header className={styles.entete}>
        <div>
          <h1>Suivi de flotte</h1>
          <p>{flotte.nom} · {zone ? `Zone autorisée de ${formatNombre.format(zone.rayonMetres)} m` : 'Aucune zone définie'}</p>
        </div>
      </header>
      <dl className={styles.compteurs}>
        <div><dt>Véhicules</dt><dd>{vehicules.length}</dd></div>
        <div><dt>Hors zone</dt><dd className={styles.horsZone}>{zone && marqueurs.length ? horsZone : '—'}</dd></div>
      </dl>
      <div className={styles.supervision}>
        <section className={styles.panneau} aria-label="Carte de la flotte">
          <FleetMap zone={zone} vehicules={marqueurs} hauteur={390} legende readOnly />
        </section>
        <DernieresAlertes flotteId={flotte.id} notification={derniereNotification} statut={status} />
      </div>
    </>
  )
}

function DernieresAlertes({ flotteId, notification, statut }) {
  const [resultat, setResultat] = useState(null)
  const [tentative, setTentative] = useState(0)

  useEffect(() => {
    let actif = true
    getAlertesFlotte(flotteId).then(
      (alertes) => { if (actif) setResultat({ alertes: alertes.slice(0, 3) }) },
      (erreur) => { if (actif) setResultat({ erreur: messageErreur(erreur) }) },
    )
    return () => { actif = false }
  }, [flotteId, notification, statut, tentative])

  return (
    <section className={styles.panneau}>
      <h2>Dernières alertes</h2>
      {!resultat && <Chargement texte="Chargement des alertes…" />}
      {resultat?.erreur && (
        <ErreurBloc message={resultat.erreur} onReessayer={() => setTentative((valeur) => valeur + 1)} />
      )}
      {resultat?.alertes?.length === 0 && <p>Aucune alerte enregistrée.</p>}
      <ul className={styles.alertes}>
        {resultat?.alertes?.map((alerte) => {
          const retour = Boolean(alerte.horodatageEntree)
          const date = lireDateUtc(alerte.horodatageEntree ?? alerte.horodatageSortie)
          return (
            <li key={alerte.id}>
              <strong className={retour ? styles.actifs : styles.horsZone}>
                {retour ? 'Retour en zone' : 'Sortie de zone'} · {alerte.immatriculation ?? `Véhicule ${alerte.vehiculeId}`}
              </strong>
              {date && <time dateTime={date.toISOString()}>{formatDate.format(date)}</time>}
            </li>
          )
        })}
      </ul>
      <Link className={styles.secondaire} to={`/gestion/alertes/${flotteId}`}>Voir le journal</Link>
    </section>
  )
}
