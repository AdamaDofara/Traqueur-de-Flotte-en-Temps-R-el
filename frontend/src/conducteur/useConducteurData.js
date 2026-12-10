import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { messageErreur } from '../api/client.js'
import { getAlertesConducteur, getVehiculeConducteur } from '../api/conducteur.js'

// Sans véhicule, on revérifie régulièrement : le gestionnaire peut l'associer à tout moment.
const INTERVALLE_SANS_VEHICULE_MS = 30_000

/**
 * Véhicule (avec zone et dernière position) et alertes du conducteur.
 * vehicule : undefined pendant le premier chargement, null si aucun véhicule n'est associé.
 */
export function useConducteurData(conducteurId) {
  const [vehicule, setVehicule] = useState(undefined)
  const [alertes, setAlertes] = useState([])
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState('')
  const [erreurAlertes, setErreurAlertes] = useState('')
  const actif = useRef(true)

  // Les setState n'ont lieu que dans des rappels, après la réponse du back.
  const appliquerAlertes = useCallback((resultat) => {
    if (!actif.current) return
    if (resultat.status === 'fulfilled') {
      setAlertes(resultat.value)
      setErreurAlertes('')
    } else {
      setErreurAlertes(messageErreur(resultat.reason, 'Historique indisponible.'))
    }
  }, [])

  const appliquerVehicule = useCallback((resultat, silencieux) => {
    if (!actif.current) return
    if (resultat.status === 'fulfilled') {
      setVehicule(resultat.value)
      setErreur('')
    } else if (!silencieux) {
      setErreur(messageErreur(resultat.reason, 'Impossible de récupérer votre véhicule.'))
    }
    setChargement(false)
  }, [])

  const rechargerAlertes = useCallback(
    () =>
      Promise.allSettled([getAlertesConducteur(conducteurId)]).then(([resultat]) =>
        appliquerAlertes(resultat),
      ),
    [conducteurId, appliquerAlertes],
  )

  const charger = useCallback(
    ({ silencieux = false } = {}) =>
      Promise.allSettled([getVehiculeConducteur(conducteurId), getAlertesConducteur(conducteurId)]).then(
        ([resultatVehicule, resultatAlertes]) => {
          appliquerAlertes(resultatAlertes)
          appliquerVehicule(resultatVehicule, silencieux)
        },
      ),
    [conducteurId, appliquerAlertes, appliquerVehicule],
  )

  const recharger = useCallback(
    ({ silencieux = false } = {}) => {
      if (!silencieux) setChargement(true)
      return charger({ silencieux })
    },
    [charger],
  )

  useEffect(() => {
    actif.current = true
    charger()
    return () => {
      actif.current = false
    }
  }, [charger])

  useEffect(() => {
    if (vehicule !== null) return undefined
    const minuteur = setInterval(() => recharger({ silencieux: true }), INTERVALLE_SANS_VEHICULE_MS)
    return () => clearInterval(minuteur)
  }, [vehicule, recharger])

  return useMemo(
    () => ({ vehicule, alertes, chargement, erreur, erreurAlertes, recharger, rechargerAlertes }),
    [vehicule, alertes, chargement, erreur, erreurAlertes, recharger, rechargerAlertes],
  )
}
