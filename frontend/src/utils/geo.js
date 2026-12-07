const RAYON_TERRE_METRES = 6_371_000

const radians = (degres) => (degres * Math.PI) / 180

/** Distance en mètres entre deux points { latitude, longitude } (formule de haversine). */
export function distanceMetres(a, b) {
  const dLat = radians(b.latitude - a.latitude)
  const dLon = radians(b.longitude - a.longitude)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(dLon / 2) ** 2
  return 2 * RAYON_TERRE_METRES * Math.asin(Math.sqrt(Math.min(1, h)))
}

/**
 * Zone d'une flotte au format front, ou null si elle n'est pas définie.
 * Accepte un FlotteDTO ou un ConducteurVehiculeDTO (mêmes noms de champs).
 */
export function zoneDepuis(dto) {
  const { centreLatitude, centreLongitude, rayonMetres } = dto ?? {}
  if (
    !Number.isFinite(centreLatitude) ||
    !Number.isFinite(centreLongitude) ||
    !Number.isFinite(rayonMetres) ||
    rayonMetres <= 0
  ) {
    return null
  }
  return { latitude: centreLatitude, longitude: centreLongitude, rayonMetres }
}

/** true / false, ou null si la zone ou la position manque. Même règle que le back (distance > rayon). */
export function estHorsZone(position, zone) {
  if (!position || !zone) return null
  return distanceMetres(position, zone) > zone.rayonMetres
}

const ECART_MAX_MS = 60_000

/**
 * Vitesse en km/h entre les deux dernières positions d'un trajet ({ latitude, longitude, recueA }).
 * Le back n'envoie pas de vitesse : on la déduit de la distance et du temps écoulé.
 */
export function vitesseKmh(trajet) {
  if (!trajet || trajet.length < 2) return null
  const precedente = trajet[trajet.length - 2]
  const derniere = trajet[trajet.length - 1]
  const ecart = Date.parse(derniere.recueA) - Date.parse(precedente.recueA)
  if (!Number.isFinite(ecart) || ecart <= 0 || ecart > ECART_MAX_MS) return null
  return (distanceMetres(precedente, derniere) / (ecart / 1000)) * 3.6
}
