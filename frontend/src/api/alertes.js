import { api } from './client.js'

// Voir AlerteController, AlerteAdminController et VehiculeController.
// AlerteResponseDTO : { id, vehiculeId, horodatageSortie, latitudeSortie, longitudeSortie,
//                       horodatageEntree, latitudeEntree, longitudeEntree, immatriculation,
//                       flotteId, flotteNom, conducteurId, conducteurPrenom, conducteurNom,
//                       gestionnaireId, gestionnairePrenom, gestionnaireNom }
// horodatageEntree à null = alerte en cours. Le conducteur est celui qui conduisait lors de la sortie.
// Les horodatages sont des Instant UTC (suffixe « Z ») ; lireDateUtc accepte aussi l'ancien format sans fuseau.

/** Gestionnaire propriétaire ou administrateur. → AlerteResponseDTO[] (plus récente d'abord) */
export async function getAlertesFlotte(flotteId) {
  const { data } = await api.get(`/api/flottes/${flotteId}/alertes`)
  return data
}

/** Gestionnaire de la flotte du véhicule ou administrateur. → AlerteResponseDTO[] (plus récente d'abord) */
export async function getAlertesVehicule(vehiculeId) {
  const { data } = await api.get(`/api/vehicules/${vehiculeId}/alertes`)
  return data
}

/** Administrateur : toutes les alertes, toutes flottes confondues. → AlerteResponseDTO[] (plus récente d'abord) */
export async function getToutesAlertes() {
  const { data } = await api.get('/api/alertes')
  return data
}

/** Convertit une date UTC du back (avec ou sans fuseau) en Date. */
export function lireDateUtc(valeur) {
  if (!valeur) return null
  const texte = String(valeur)
  const avecFuseau = /([zZ]|[+-]\d{2}:?\d{2})$/.test(texte) ? texte : `${texte}Z`
  const date = new Date(avecFuseau)
  return Number.isNaN(date.getTime()) ? null : date
}
