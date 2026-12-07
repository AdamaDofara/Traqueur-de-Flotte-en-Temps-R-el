import { useMemo } from 'react'
import FleetMap from '../components/FleetMap.jsx'

/** Carte du conducteur : sa zone, sa position (« Vous ») et son trajet récent. */
export default function CarteConducteur({ vehicule, zone, position, trajet, horsZone, hauteur = 640, legende = true }) {
  const vehicules = useMemo(
    () =>
      position
        ? [{ id: vehicule.id, latitude: position.latitude, longitude: position.longitude, horsZone, libelle: 'Vous' }]
        : [],
    [vehicule.id, position, horsZone],
  )
  const trajets = useMemo(() => new Map([[vehicule.id, trajet ?? []]]), [vehicule.id, trajet])

  return (
    <FleetMap
      zone={zone}
      vehicules={vehicules}
      trajets={trajets}
      suivreId={vehicule.id}
      hauteur={hauteur}
      legende={legende}
      label={horsZone ? 'Carte : votre position est hors de la zone autorisée' : 'Carte de votre position et de la zone autorisée'}
      readOnly
    />
  )
}
