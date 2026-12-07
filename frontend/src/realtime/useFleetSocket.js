import { useEffect, useMemo, useRef, useState } from 'react'
import { MODE_SIMULE } from './mode.js'
import { simulerFlotte } from './simulation.js'
import { connecterStomp } from './stompClient.js'
import { ajouterPosition, creerTrajets, dernieresPositions } from './trails.js'

const MAX_ALERTES = 50

function etatInitial(flotteId, positionsInitiales) {
  return { flotteId, trajets: creerTrajets(positionsInitiales ?? []), alerts: [], status: 'connexion' }
}

/**
 * Temps réel d'une flotte (gestionnaire propriétaire ou administrateur).
 *
 * Topics :
 *   /topic/flottes/{flotteId}/positions → PositionGpsMessage
 *   /topic/flottes/{flotteId}/alertes   → AlerteNotificationDTO (OUVERTE, CLOTUREE)
 *
 * @param options.positionsInitiales PositionGpsMessage[] (GET /api/flottes/{id}/positions)
 * @param options.zone, options.vehicules [{ id, immatriculation, position? }] utilisés par le mode simulé
 * @returns {{ positions, trajets, alerts, status }}
 *   positions : Map<vehiculeId, dernière position> ; trajets : Map<vehiculeId, jusqu'à 200 positions> ;
 *   alerts : notifications reçues, plus récentes d'abord (50 max) ;
 *   status : 'inactif' | 'connexion' | 'connecte' | 'reconnexion'
 */
export function useFleetSocket(flotteId, options = {}) {
  const [etat, setEtat] = useState(() => etatInitial(flotteId, options.positionsInitiales))

  if (etat.flotteId !== flotteId) {
    setEtat(etatInitial(flotteId, options.positionsInitiales))
  }

  const optionsRef = useRef(options)
  useEffect(() => {
    optionsRef.current = options
  })

  useEffect(() => {
    if (flotteId == null) return undefined

    const surPosition = (position) =>
      setEtat((e) => (e.flotteId === position.flotteId ? { ...e, trajets: ajouterPosition(e.trajets, position) } : e))
    const surAlerte = (alerte) =>
      setEtat((e) =>
        e.flotteId === alerte.flotteId ? { ...e, alerts: [alerte, ...e.alerts].slice(0, MAX_ALERTES) } : e,
      )
    const surStatut = (status) => setEtat((e) => (e.status === status ? e : { ...e, status }))

    if (MODE_SIMULE) {
      const { zone, vehicules = [] } = optionsRef.current
      return simulerFlotte({ flotteId, zone, vehicules, surPosition, surAlerte, surStatut })
    }

    return connecterStomp({
      abonnements: [
        { destination: `/topic/flottes/${flotteId}/positions`, surMessage: surPosition },
        { destination: `/topic/flottes/${flotteId}/alertes`, surMessage: surAlerte },
      ],
      surStatut,
    })
  }, [flotteId])

  const positions = useMemo(() => dernieresPositions(etat.trajets), [etat.trajets])
  return {
    positions,
    trajets: etat.trajets,
    alerts: etat.alerts,
    status: flotteId == null ? 'inactif' : etat.status,
  }
}
