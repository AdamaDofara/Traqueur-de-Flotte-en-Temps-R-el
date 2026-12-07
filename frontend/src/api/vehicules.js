import { api } from './client.js'

// Voir VehiculeController : /api/vehicules
// VehiculeResponseDTO : { id, immatriculation, type (VOITURE|CAMION|MOTO), actif, flotteId, conducteurId }

export async function getVehiculesFlotte(flotteId) {
  const { data } = await api.get(`/api/vehicules/flotte/${flotteId}`)
  return data
}

export async function getVehicule(id) {
  const { data } = await api.get(`/api/vehicules/${id}`)
  return data
}

export const LIBELLES_TYPE = {
  VOITURE: 'Voiture',
  CAMION: 'Camion',
  MOTO: 'Moto',
}
