import { api } from './client.js'

// Voir UserController : /api/users

/** @param {{nom, prenom, email, motDePasse, role, telephone?}} donnees → UserResponseDTO */
export async function inscrire(donnees) {
  const { data } = await api.post('/api/users/inscription', donnees)
  return data
}

/** → { accessToken, tokenType, expiresIn (s), utilisateur: UserResponseDTO, message } */
export async function connecter({ email, motDePasse }) {
  const { data } = await api.post('/api/users/connexion', { email, motDePasse })
  return data
}

export async function deconnecter() {
  await api.post('/api/users/deconnexion')
}

/** Profil de l'utilisateur connecté (l'id doit être celui du JWT). → UserResponseDTO */
export async function getProfil(id) {
  const { data } = await api.get(`/api/users/${id}`)
  return data
}

/** Administrateur. → UserDTO[] { id, nom, prenom, email, telephone, role, actif } (motDePasse toujours null) */
export async function getUtilisateurs() {
  const { data } = await api.get('/api/users')
  return data
}

/**
 * Son propre profil. { nom, prenom, email, telephone } → UserResponseDTO.
 * telephone absent = conservé, "" = effacé ; le rôle et l'état du compte ne changent jamais.
 * Erreurs { erreur, champ } : 400 (champ nom, prenom ou email), 409 (email ou telephone),
 * 403 autre compte (sans champ).
 */
export async function modifierProfil(id, donnees) {
  const { data } = await api.put(`/api/users/${id}`, donnees)
  return data
}

/**
 * Son propre mot de passe. → { message }.
 * Erreurs 400 { erreur, champ } : motDePasseActuel (incorrect), nouveauMotDePasse
 * (moins de 8 caractères, ou identique à l'actuel) ; 403 autre compte (sans champ).
 */
export async function changerMotDePasse(id, { motDePasseActuel, nouveauMotDePasse }) {
  const { data } = await api.put(`/api/users/${id}/mot-de-passe`, { motDePasseActuel, nouveauMotDePasse })
  return data
}

/**
 * Gestionnaire ou administrateur : compte CONDUCTEUR dont l'e-mail correspond exactement
 * (casse ignorée), pour l'associer à un véhicule.
 * → ConducteurRechercheDTO { id, prenom, nom, email, telephone, actif, vehiculeId, immatriculation }
 *   (vehiculeId et immatriculation à null si le conducteur n'a pas encore de véhicule).
 * Erreurs : 400 (e-mail vide), 403, 404 « Aucun compte conducteur avec cette adresse e-mail. »
 */
export async function rechercherConducteur(email) {
  const { data } = await api.get('/api/users/conducteurs', { params: { email } })
  return data
}

/**
 * Administrateur : active (true) ou désactive (false) un compte. Un compte désactivé ne peut plus
 * se connecter. → UserResponseDTO. Erreurs : 400, 403 (pas admin, ou son propre compte), 404.
 */
export async function changerEtatCompte(id, actif) {
  const { data } = await api.patch(`/api/users/${id}/actif`, { actif })
  return data
}
