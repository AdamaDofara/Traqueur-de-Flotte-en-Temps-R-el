import { api } from './client.js'

/**
 * Véhicule du conducteur connecté, avec la zone de sa flotte et sa dernière position.
 * → ConducteurVehiculeDTO { id, immatriculation, type, actif, flotteId, flotteNom,
 *     centreLatitude, centreLongitude, rayonMetres,
 *     derniereLatitude, derniereLongitude, dernierePositionRecueA }
 * → null si aucun véhicule ne lui est associé (404).
 */
export async function getVehiculeConducteur(conducteurId) {
  try {
    const { data } = await api.get(`/api/vehicules/conducteur/${conducteurId}`)
    return data
  } catch (erreur) {
    if (erreur.response?.status === 404) return null
    throw erreur
  }
}

/**
 * Alertes déclenchées pendant que ce conducteur conduisait, plus récentes d'abord.
 * → AlerteResponseDTO[] (horodatages UTC sans « Z » : voir lireDateUtc)
 */
export async function getAlertesConducteur(conducteurId) {
  const { data } = await api.get(`/api/conducteurs/${conducteurId}/alertes`)
  return data
}
