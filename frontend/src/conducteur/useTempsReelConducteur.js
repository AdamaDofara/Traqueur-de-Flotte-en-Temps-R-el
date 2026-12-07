import { useMemo } from 'react'

/**
 * Position, trajet, alerte et état de la connexion temps réel du conducteur.
 * Version statique : seule la dernière position connue du back est affichée.
 * Le branchement WebSocket arrive avec useDriverSocket.
 */
export function useTempsReelConducteur(_conducteurId, vehicule) {
  return useMemo(() => {
    const position =
      vehicule && Number.isFinite(vehicule.derniereLatitude) && Number.isFinite(vehicule.derniereLongitude)
        ? {
            vehiculeId: vehicule.id,
            flotteId: vehicule.flotteId,
            latitude: vehicule.derniereLatitude,
            longitude: vehicule.derniereLongitude,
            recueA: vehicule.dernierePositionRecueA,
          }
        : null
    return {
      position,
      trajet: position ? [position] : [],
      alerte: null,
      status: vehicule ? 'hors-ligne' : 'inactif',
    }
  }, [vehicule])
}
