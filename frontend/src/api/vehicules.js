import { api } from './client.js'

// Voir VehiculeController : /api/vehicules (JWT). Lecture : gestionnaire de la flotte ou administrateur ;
// création, modification, suppression, association : gestionnaire de la flotte seulement (admin : 403).
// VehiculeResponseDTO : { id, immatriculation, type (VOITURE|CAMION|MOTO), actif, flotteId,
//   conducteurId, conducteurPrenom, conducteurNom } (conducteur à null si le véhicule n'en a pas)

export async function getVehiculesFlotte(flotteId) {
  const { data } = await api.get(`/api/vehicules/flotte/${flotteId}`)
  return data
}

export async function getVehicule(id) {
  const { data } = await api.get(`/api/vehicules/${id}`)
  return data
}

/** → VehiculeResponseDTO (201). Erreurs : 400 (champ manquant), 404 (flotte), 409 (immatriculation déjà utilisée). */
export async function creerVehicule({ immatriculation, type, flotteId }) {
  const { data } = await api.post('/api/vehicules', { immatriculation, type, flotteId })
  return data
}

/** → VehiculeResponseDTO. Erreurs : 400, 404, 409 (immatriculation déjà utilisée). */
export async function modifierVehicule(id, { immatriculation, type }) {
  const { data } = await api.put(`/api/vehicules/${id}`, { immatriculation, type })
  return data
}

/** Supprime le véhicule et ses alertes ; le compte du conducteur est conservé. → 204. Erreur : 404. */
export async function supprimerVehicule(id) {
  await api.delete(`/api/vehicules/${id}`)
}

/**
 * Associe un compte CONDUCTEUR au véhicule, qui devient actif (suivi par le simulateur).
 * → VehiculeResponseDTO. Erreurs : 400 (pas un conducteur), 404, 409 (conducteur déjà associé
 * à un autre véhicule, ou véhicule qui a déjà un conducteur : dissocier d'abord).
 */
export async function associerConducteur(vehiculeId, conducteurId) {
  const { data } = await api.put(`/api/vehicules/${vehiculeId}/conducteur`, { conducteurId })
  return data
}

/** Retire le conducteur ; le véhicule devient inactif. → VehiculeResponseDTO. Erreur : 404. */
export async function dissocierConducteur(vehiculeId) {
  const { data } = await api.delete(`/api/vehicules/${vehiculeId}/conducteur`)
  return data
}

export const LIBELLES_TYPE = {
  VOITURE: 'Voiture',
  CAMION: 'Camion',
  MOTO: 'Moto',
}

// Nom de l'icône <Icon> pour chaque type.
export const ICONES_TYPE = {
  VOITURE: 'voiture',
  CAMION: 'camion',
  MOTO: 'moto',
}
