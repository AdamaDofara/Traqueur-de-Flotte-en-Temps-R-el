import { api } from './client.js'

// Voir AlerteController.
// AlerteResponseDTO : { id, vehiculeId, horodatageSortie, latitudeSortie, longitudeSortie,
//                       horodatageEntree, latitudeEntree, longitudeEntree }
// Les horodatages sont des Instant UTC (suffixe « Z ») ; lireDateUtc accepte aussi l'ancien format sans fuseau.

/** Gestionnaire propriétaire ou administrateur. → AlerteResponseDTO[] (plus récente d'abord) */
export async function getAlertesFlotte(flotteId) {
  const { data } = await api.get(`/api/flottes/${flotteId}/alertes`)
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
