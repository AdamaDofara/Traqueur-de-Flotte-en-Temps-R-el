import { api } from './client.js'

// Voir FlotteController : /flottes (sans préfixe /api). Toutes les routes exigent le JWT :
// l'utilisateur est lu dans le jeton, les anciens paramètres gestionnaireId / utilisateurId ne sont plus envoyés.

// FlotteDTO : { id, nom, centreLatitude, centreLongitude, rayonMetres, gestionnaireId, gestionnairePrenom,
//   gestionnaireNom, nombreVehicules, nombreVehiculesActifs } (zone à null si elle n'est pas définie)

/** Administrateur : toutes les flottes ; gestionnaire : les siennes ; conducteur : 403. → FlotteDTO[] */
export async function getFlottes() {
  const { data } = await api.get('/flottes')
  return data
}

/** Le gestionnaire lui-même ou l'administrateur. → FlotteDTO[] */
export async function getFlottesGestionnaire(gestionnaireId) {
  const { data } = await api.get(`/flottes/gestionnaire/${gestionnaireId}`)
  return data
}

/**
 * Gestionnaire propriétaire ou administrateur.
 * → FlotteDetailDTO (zone, gestionnaire, nombreVehiculesActifs, vehicules [{ id, immatriculation, type, actif,
 *   conducteurId, conducteurPrenom, conducteurNom }])
 */
export async function getFlotte(flotteId) {
  const { data } = await api.get(`/flottes/${flotteId}`)
  return data
}

/**
 * Crée une flotte pour le gestionnaire connecté (2 au maximum). Zone facultative : les trois valeurs ou aucune.
 * → FlotteDTO. Erreurs : 400 (nom, zone, 2 flottes max), 403 (pas gestionnaire), 409 (nom déjà pris).
 */
export async function creerFlotte({ nom, centreLatitude = null, centreLongitude = null, rayonMetres = null }) {
  const { data } = await api.post('/flottes', { nom, centreLatitude, centreLongitude, rayonMetres })
  return data
}

/**
 * Gestionnaire propriétaire (JWT). Remplace le nom et la zone ; zone à null = zone supprimée.
 * → FlotteDTO. Erreurs : 400 (nom, zone incomplète, rayon ≤ 0), 403, 404, 409 (nom déjà pris).
 */
export async function modifierFlotte(flotteId, { nom, centreLatitude = null, centreLongitude = null, rayonMetres = null }) {
  const { data } = await api.put(`/flottes/${flotteId}`, { nom, centreLatitude, centreLongitude, rayonMetres })
  return data
}

/**
 * Gestionnaire propriétaire (JWT). Supprime la flotte, ses véhicules et leurs alertes ;
 * les conducteurs sont dissociés, leurs comptes conservés. → 204. Erreurs : 403, 404.
 */
export async function supprimerFlotte(flotteId) {
  await api.delete(`/flottes/${flotteId}`)
}

/** Dernières positions connues d'une flotte. → PositionGpsMessage[] */
export async function getPositionsFlotte(flotteId) {
  const { data } = await api.get(`/api/flottes/${flotteId}/positions`)
  return data
}
