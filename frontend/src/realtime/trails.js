// Historique des positions, gardé en mémoire côté front (le back ne garde que la dernière).
// Structure : Map<vehiculeId, Position[]>, du plus ancien au plus récent.
// Position = PositionGpsMessage { vehiculeId, flotteId, latitude, longitude, recueA, vitesseKmh }.

export const MAX_POSITIONS_PAR_VEHICULE = 200

const VIDE = new Map()

/** Map de trajets à partir d'une liste de positions (dernières positions connues, par exemple). */
export function creerTrajets(positions = [], max = MAX_POSITIONS_PAR_VEHICULE) {
  return positions.reduce((trajets, position) => ajouterPosition(trajets, position, max), VIDE)
}

/**
 * Ajoute une position au trajet de son véhicule et renvoie une nouvelle Map
 * (ou la même si la position est ignorée). Au-delà de `max` points, les plus anciens sont retirés.
 * Sont ignorés : les doublons (même recueA) et les positions plus anciennes que la dernière connue.
 */
export function ajouterPosition(trajets, position, max = MAX_POSITIONS_PAR_VEHICULE) {
  if (!position || position.vehiculeId == null) return trajets
  if (!Number.isFinite(position.latitude) || !Number.isFinite(position.longitude)) return trajets

  const actuel = trajets.get(position.vehiculeId) ?? []
  const derniere = actuel[actuel.length - 1]
  if (derniere) {
    if (derniere.recueA === position.recueA) return trajets
    if (Date.parse(position.recueA) < Date.parse(derniere.recueA)) return trajets
  }

  const debut = Math.max(0, actuel.length + 1 - max)
  const suivant = [...actuel.slice(debut), position]
  const copie = new Map(trajets)
  copie.set(position.vehiculeId, suivant)
  return copie
}

/** Dernière position de chaque véhicule : Map<vehiculeId, Position>. */
export function dernieresPositions(trajets) {
  const resultat = new Map()
  for (const [id, trajet] of trajets) {
    if (trajet.length > 0) resultat.set(id, trajet[trajet.length - 1])
  }
  return resultat
}
