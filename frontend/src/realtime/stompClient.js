import { Client } from '@stomp/stompjs'
import { lireSession, signalerSessionExpiree, tokenExpire } from '../auth/session.js'

// Endpoint STOMP natif du back (sans SockJS), relayé par le proxy Vite en dev.
export function urlWebSocket() {
  const protocole = window.location.protocol === 'https:' ? 'wss' : 'ws'
  return `${protocole}://${window.location.host}/ws`
}

const DELAI_RECONNEXION_MS = 3000

/**
 * Ouvre une connexion STOMP authentifiée et s'abonne aux destinations données.
 * Reconnexion automatique toutes les 3 s ; les abonnements sont refaits à chaque connexion.
 *
 * @param abonnements [{ destination, surMessage(corpsJson) }]
 * @param surStatut   (status) => void : 'connexion' | 'connecte' | 'reconnexion'
 * @returns fonction de fermeture
 */
export function connecterStomp({ abonnements, surStatut }) {
  const client = new Client({
    brokerURL: urlWebSocket(),
    reconnectDelay: DELAI_RECONNEXION_MS,
    // Le simple broker de Spring n'a pas de heartbeat configuré.
    heartbeatIncoming: 0,
    heartbeatOutgoing: 0,

    // Le JWT est relu à chaque tentative : il est envoyé dans la trame CONNECT.
    beforeConnect: async (c) => {
      const session = lireSession()
      if (!session || tokenExpire(session)) {
        await c.deactivate()
        signalerSessionExpiree()
        return
      }
      c.connectHeaders = { Authorization: `Bearer ${session.token}` }
    },

    onConnect: () => {
      for (const { destination, surMessage } of abonnements) {
        client.subscribe(destination, (message) => {
          let corps
          try {
            corps = JSON.parse(message.body)
          } catch {
            return
          }
          surMessage(corps)
        })
      }
      surStatut('connecte')
    },

    // Fermeture inattendue (back arrêté, réseau coupé) : stompjs retentera seul.
    onWebSocketClose: () => {
      if (client.active) surStatut('reconnexion')
    },

    // Trame ERROR : JWT refusé ou expiré, compte désactivé, abonnement interdit.
    onStompError: (trame) => {
      const message = trame.headers?.message ?? ''
      if (/jwt|jeton|expir|compte/i.test(message)) {
        client.deactivate()
        signalerSessionExpiree()
      } else {
        console.warn('[STOMP] Erreur du serveur :', message)
      }
    },
  })

  surStatut('connexion')
  client.activate()
  return () => {
    client.deactivate()
  }
}
