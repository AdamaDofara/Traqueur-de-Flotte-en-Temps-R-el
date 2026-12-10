// Mode simulé (VITE_MOCK_REALTIME=true) : reproduit dans le navigateur le simulateur Java
// (simulateur/SimulateurApp.java) et le géorepérage du back, avec les mêmes formats de messages.

import { distanceMetres } from '../utils/geo.js'

export const ZONE_DEMO = { latitude: 49.4179, longitude: 2.8261, rayonMetres: 3000 }

const TICK_MS = 3000
const METRES_PAR_DEGRE = 111_320
const VIRAGE_MAX = (25 * Math.PI) / 180

const normaliser = (a) => {
  const r = a % (2 * Math.PI)
  return r < 0 ? r + 2 * Math.PI : r
}
const normaliserSigne = (a) => {
  const r = normaliser(a)
  return r > Math.PI ? r - 2 * Math.PI : r
}
const gauss = () => {
  const u = 1 - Math.random()
  const v = Math.random()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}
const entre = (min, max) => min + Math.floor(Math.random() * (max - min + 1))

/** Véhicule simulé : DANS_ZONE → SORTIE → DEHORS → RETOUR (si `demo`), comme le simulateur Java. */
function creerVehicule({ id, flotteId, zone, depart, demo }) {
  let latitude
  let longitude
  if (depart) {
    ;({ latitude, longitude } = depart)
  } else {
    const r = zone.rayonMetres * 0.5 * Math.sqrt(Math.random())
    const a = Math.random() * 2 * Math.PI
    latitude = zone.latitude + (r * Math.cos(a)) / METRES_PAR_DEGRE
    longitude = zone.longitude + (r * Math.sin(a)) / (METRES_PAR_DEGRE * Math.cos((zone.latitude * Math.PI) / 180))
  }
  let cap = Math.random() * 2 * Math.PI
  let phase = 'DANS_ZONE'
  let ticks = 0
  // Durées plus courtes que le simulateur Java pour voir une alerte rapidement.
  let dureeDans = entre(6, 10)
  let dureeDehors = entre(4, 6)

  const dx = () => (longitude - zone.longitude) * METRES_PAR_DEGRE * Math.cos((latitude * Math.PI) / 180)
  const dy = () => (latitude - zone.latitude) * METRES_PAR_DEGRE
  const capVersCentre = () => normaliser(Math.atan2(-dx(), -dy()))

  return {
    avancer() {
      const distance = Math.hypot(dx(), dy())
      let vitesse = 8 + Math.random() * 6
      let cible
      if (phase === 'DANS_ZONE') {
        cible = cap + (gauss() * 12 * Math.PI) / 180
        if (distance > zone.rayonMetres * 0.8) cible = capVersCentre()
        if (demo && ++ticks >= dureeDans) [phase, ticks] = ['SORTIE', 0]
      } else if (phase === 'SORTIE') {
        vitesse = 18 + Math.random() * 4
        cible = capVersCentre() + Math.PI + (gauss() * 6 * Math.PI) / 180
        if (distance > zone.rayonMetres * 1.3) [phase, ticks] = ['DEHORS', 0]
      } else if (phase === 'DEHORS') {
        cible = cap + (gauss() * 12 * Math.PI) / 180
        if (++ticks >= dureeDehors) [phase, ticks] = ['RETOUR', 0]
      } else {
        vitesse = 18 + Math.random() * 4
        cible = capVersCentre()
        if (distance < zone.rayonMetres * 0.5) {
          ;[phase, ticks] = ['DANS_ZONE', 0]
          dureeDans = entre(6, 10)
          dureeDehors = entre(4, 6)
        }
      }
      const ecart = normaliserSigne(cible - cap)
      cap = normaliser(cap + Math.max(-VIRAGE_MAX, Math.min(VIRAGE_MAX, ecart)))
      const d = vitesse * (TICK_MS / 1000)
      latitude += (d * Math.cos(cap)) / METRES_PAR_DEGRE
      longitude += (d * Math.sin(cap)) / (METRES_PAR_DEGRE * Math.cos((latitude * Math.PI) / 180))
      return {
        vehiculeId: id,
        flotteId,
        latitude,
        longitude,
        recueA: new Date().toISOString(),
        vitesseKmh: Math.round(vitesse * 36) / 10,
      }
    },
  }
}

let prochainAlerteId = 900_000

/** Géorepérage simulé : OUVERTE à la sortie, RAPPEL à chaque point dehors, CLOTUREE au retour. */
function creerControleZone(zone, immatriculation) {
  let ouverte = null
  return (position) => {
    const horsZone = distanceMetres(position, zone) > zone.rayonMetres
    const base = {
      flotteId: position.flotteId,
      vehiculeId: position.vehiculeId,
      immatriculation,
      latitude: position.latitude,
      longitude: position.longitude,
      horodatage: position.recueA,
    }
    if (horsZone && !ouverte) {
      ouverte = { alerteId: prochainAlerteId++ }
      return { ...base, alerteId: ouverte.alerteId, type: 'OUVERTE', titre: `Sortie de zone · ${immatriculation}`, message: 'Vous êtes sorti de la zone autorisée.' }
    }
    if (horsZone && ouverte) {
      return { ...base, alerteId: ouverte.alerteId, type: 'RAPPEL', titre: `Toujours hors zone · ${immatriculation}`, message: 'Vous êtes toujours hors de la zone autorisée.' }
    }
    if (!horsZone && ouverte) {
      const alerteId = ouverte.alerteId
      ouverte = null
      return { ...base, alerteId, type: 'CLOTUREE', titre: `Retour confirmé · ${immatriculation}`, message: 'Vous êtes de retour dans la zone autorisée.' }
    }
    return null
  }
}

function demarrer(vehicules, { surPosition, surAlerte, surStatut }) {
  surStatut('connexion')
  const connexion = setTimeout(() => surStatut('connecte'), 600)
  const minuteur = setInterval(() => {
    for (const { simule, controleZone } of vehicules) {
      const position = simule.avancer()
      surPosition(position)
      const alerte = controleZone(position)
      if (alerte) surAlerte(alerte)
    }
  }, TICK_MS)
  return () => {
    clearTimeout(connexion)
    clearInterval(minuteur)
  }
}

/** Simulation pour un conducteur : un véhicule de démo qui sort régulièrement de la zone. */
export function simulerConducteur({ vehiculeId, flotteId, zone, positionInitiale, immatriculation, ...rappels }) {
  const zoneEffective = zone ?? ZONE_DEMO
  const vehicule = {
    simule: creerVehicule({ id: vehiculeId, flotteId, zone: zoneEffective, depart: positionInitiale, demo: true }),
    controleZone: creerControleZone(zoneEffective, immatriculation ?? 'DEMO'),
  }
  return demarrer([vehicule], rappels)
}

/** Simulation pour une flotte : un véhicule sur trois sort de la zone (pas de RAPPEL côté gestionnaire). */
export function simulerFlotte({ flotteId, zone, vehicules, surAlerte, ...rappels }) {
  const zoneEffective = zone ?? ZONE_DEMO
  const simules = vehicules.map((v, index) => ({
    simule: creerVehicule({ id: v.id, flotteId, zone: zoneEffective, depart: v.position, demo: index % 3 === 0 }),
    controleZone: creerControleZone(zoneEffective, v.immatriculation ?? `DEMO-${v.id}`),
  }))
  return demarrer(simules, {
    ...rappels,
    surAlerte: (alerte) => alerte.type !== 'RAPPEL' && surAlerte(alerte),
  })
}
