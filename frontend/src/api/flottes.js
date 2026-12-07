import { api } from './client.js'

// Voir FlotteController : /flottes (sans préfixe /api)

/** Toutes les flottes. → FlotteDTO[] { id, nom, centreLatitude, centreLongitude, rayonMetres, gestionnaireId } */
export async function getFlottes() {
  const { data } = await api.get('/flottes')
  return data
}

export async function getFlottesGestionnaire(gestionnaireId) {
  const { data } = await api.get(`/flottes/gestionnaire/${gestionnaireId}`)
  return data
}

/** Gestionnaire propriétaire ou administrateur. → FlotteDetailDTO (zone + vehicules + nombreVehiculesActifs) */
export async function getFlotte(flotteId, utilisateurId) {
  const { data } = await api.get(`/flottes/${flotteId}`, { params: { utilisateurId } })
  return data
}

/** Dernières positions connues d'une flotte. → PositionGpsMessage[] */
export async function getPositionsFlotte(flotteId) {
  const { data } = await api.get(`/api/flottes/${flotteId}/positions`)
  return data
}
