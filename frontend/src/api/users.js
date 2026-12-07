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

/** { nom, prenom, email, telephone } → UserResponseDTO */
export async function modifierProfil(id, donnees) {
  const { data } = await api.put(`/api/users/${id}`, donnees)
  return data
}
