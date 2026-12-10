import { useMemo } from 'react'
import { useDriverSocket } from '../realtime/useDriverSocket.js'
import { zoneDepuis } from '../utils/geo.js'

/**
 * Branche useDriverSocket sur le véhicule du conducteur (ConducteurVehiculeDTO).
 * La dernière position enregistrée par le back sert de point de départ au trajet.
 */
export function useTempsReelConducteur(conducteurId, vehicule) {
  const positionInitiale = useMemo(() => {
    if (!vehicule || !Number.isFinite(vehicule.derniereLatitude) || !Number.isFinite(vehicule.derniereLongitude)) {
      return null
    }
    return {
      vehiculeId: vehicule.id,
      flotteId: vehicule.flotteId,
      latitude: vehicule.derniereLatitude,
      longitude: vehicule.derniereLongitude,
      recueA: vehicule.dernierePositionRecueA,
      vitesseKmh: vehicule.derniereVitesseKmh ?? null,
    }
  }, [vehicule])

  return useDriverSocket(conducteurId, vehicule?.id ?? null, {
    positionInitiale,
    zone: zoneDepuis(vehicule),
    immatriculation: vehicule?.immatriculation,
    flotteId: vehicule?.flotteId,
  })
}
