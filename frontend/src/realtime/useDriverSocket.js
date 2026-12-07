import { useEffect, useRef, useState } from 'react'
import { MODE_SIMULE } from './mode.js'
import { simulerConducteur } from './simulation.js'
import { connecterStomp } from './stompClient.js'
import { ajouterPosition, creerTrajets } from './trails.js'

const AUCUN_TRAJET = []

function etatInitial(vehiculeId, positionInitiale) {
  return {
    vehiculeId,
    trajets: creerTrajets(positionInitiale ? [positionInitiale] : []),
    alerte: null,
    status: 'connexion',
  }
}

/**
 * Temps réel du conducteur connecté.
 *
 * Topics (réservés au conducteur lui-même) :
 *   /topic/conducteur/{conducteurId}/positions → PositionGpsMessage { vehiculeId, flotteId, latitude, longitude, recueA, vitesseKmh }
 *     (vitesseKmh : km/h, null si le back ne la connaît pas)
 *   /topic/conducteur/{conducteurId}/alertes   → AlerteNotificationDTO { alerteId, type: OUVERTE|RAPPEL|CLOTUREE, … }
 *
 * @param options.positionInitiale dernière position connue (début du trajet)
 * @param options.zone, options.immatriculation, options.flotteId utilisés par le mode simulé
 * @returns {{ position, trajet, alerte, status }}
 *   position : dernière position ou null ; trajet : jusqu'à 200 positions, en mémoire ;
 *   alerte : dernière notification reçue (null au départ) ;
 *   status : 'inactif' (pas de véhicule) | 'connexion' | 'connecte' | 'reconnexion'
 */
export function useDriverSocket(conducteurId, vehiculeId, options = {}) {
  const [etat, setEtat] = useState(() => etatInitial(vehiculeId, options.positionInitiale))

  // Changement de véhicule : on repart d'un état vierge (ajustement pendant le rendu).
  if (etat.vehiculeId !== vehiculeId) {
    setEtat(etatInitial(vehiculeId, options.positionInitiale))
  }

  // Options lues au démarrage de la simulation, sans relancer la connexion.
  const optionsRef = useRef(options)
  useEffect(() => {
    optionsRef.current = options
  })

  useEffect(() => {
    if (conducteurId == null || vehiculeId == null) return undefined

    const surPosition = (position) =>
      setEtat((e) =>
        e.vehiculeId === position.vehiculeId ? { ...e, trajets: ajouterPosition(e.trajets, position) } : e,
      )
    const surAlerte = (alerte) =>
      setEtat((e) => (alerte.vehiculeId == null || alerte.vehiculeId === e.vehiculeId ? { ...e, alerte } : e))
    const surStatut = (status) => setEtat((e) => (e.status === status ? e : { ...e, status }))

    if (MODE_SIMULE) {
      const { zone, positionInitiale, immatriculation, flotteId } = optionsRef.current
      return simulerConducteur({
        vehiculeId,
        flotteId,
        zone,
        positionInitiale,
        immatriculation,
        surPosition,
        surAlerte,
        surStatut,
      })
    }

    return connecterStomp({
      abonnements: [
        { destination: `/topic/conducteur/${conducteurId}/positions`, surMessage: surPosition },
        { destination: `/topic/conducteur/${conducteurId}/alertes`, surMessage: surAlerte },
      ],
      surStatut,
    })
  }, [conducteurId, vehiculeId])

  const trajet = etat.trajets.get(vehiculeId) ?? AUCUN_TRAJET
  return {
    position: trajet.length > 0 ? trajet[trajet.length - 1] : null,
    trajet,
    alerte: etat.alerte,
    status: vehiculeId == null || conducteurId == null ? 'inactif' : etat.status,
  }
}
