import { useMemo } from 'react'
import FleetMap from '../components/FleetMap.jsx'
import { formaterDuree } from '../utils/format.js'
import { useMaintenant } from '../utils/useMaintenant.js'
import styles from './CarteConducteur.module.css'

/** Carte du conducteur : sa zone, sa position (« Vous ») et son trajet récent. */
export default function CarteConducteur({ vehicule, zone, position, trajet, horsZone, hauteur = 230 }) {
  const maintenant = useMaintenant(1000)

  const vehicules = useMemo(
    () =>
      position
        ? [{ id: vehicule.id, latitude: position.latitude, longitude: position.longitude, horsZone, libelle: 'Vous' }]
        : [],
    [vehicule.id, position, horsZone],
  )
  const trajets = useMemo(() => new Map([[vehicule.id, trajet ?? []]]), [vehicule.id, trajet])

  const recueA = position?.recueA ? Date.parse(position.recueA) : NaN
  const fraicheur = Number.isFinite(recueA) ? formaterDuree(Math.max(0, maintenant - recueA)) : null

  return (
    <FleetMap
      zone={zone}
      vehicules={vehicules}
      trajets={trajets}
      suivreId={vehicule.id}
      hauteur={hauteur}
      label={horsZone ? 'Carte : votre position est hors de la zone autorisée' : 'Carte de votre position et de la zone autorisée'}
      readOnly
    >
      <span className={styles.pastille}>
        <span className={[styles.point, !fraicheur && styles.pointInactif].filter(Boolean).join(' ')} aria-hidden="true" />
        {fraicheur ? `Mise à jour il y a ${fraicheur}` : 'En attente de position'}
      </span>
    </FleetMap>
  )
}
