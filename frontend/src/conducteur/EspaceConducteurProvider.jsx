import { useEffect, useMemo, useRef } from 'react'
import { useAuth } from '../auth/useAuth.js'
import { estHorsZone, vitesseKmh, zoneDepuis } from '../utils/geo.js'
import { EspaceConducteurContext } from './contexte.js'
import { useConducteurData } from './useConducteurData.js'
import { useTempsReelConducteur } from './useTempsReelConducteur.js'

/**
 * Charge une fois les données du conducteur et l'état temps réel,
 * puis les partage entre la mise en page (alerte, bandeaux) et les pages.
 */
export default function EspaceConducteurProvider({ children }) {
  const { utilisateur } = useAuth()
  const donnees = useConducteurData(utilisateur.id)
  const { vehicule, rechargerAlertes } = donnees
  const tempsReel = useTempsReelConducteur(utilisateur.id, vehicule)

  const zone = useMemo(() => zoneDepuis(vehicule), [vehicule])
  const { position, trajet, alerte, status } = tempsReel
  const alerteActive = alerte && alerte.type !== 'CLOTUREE' ? alerte : null
  const horsZoneCalcule = estHorsZone(position, zone)
  const horsZone = alerteActive ? true : horsZoneCalcule
  // Vitesse envoyée par le back ; à défaut, calculée entre les deux dernières positions.
  const vitesse = useMemo(
    () => (Number.isFinite(position?.vitesseKmh) ? position.vitesseKmh : vitesseKmh(trajet)),
    [position, trajet],
  )

  // Ouverture ou clôture d'une alerte : l'historique est relu depuis le back.
  const dernierEvenement = useRef(null)
  useEffect(() => {
    if (!alerte || alerte.type === 'RAPPEL') return
    const cle = `${alerte.alerteId}-${alerte.type}`
    if (dernierEvenement.current === cle) return
    dernierEvenement.current = cle
    rechargerAlertes()
  }, [alerte, rechargerAlertes])

  const valeur = useMemo(
    () => ({
      ...donnees,
      utilisateur,
      zone,
      position,
      trajet,
      alerte,
      alerteActive,
      status,
      horsZone,
      vitesse,
    }),
    [donnees, utilisateur, zone, position, trajet, alerte, alerteActive, status, horsZone, vitesse],
  )

  return <EspaceConducteurContext.Provider value={valeur}>{children}</EspaceConducteurContext.Provider>
}
