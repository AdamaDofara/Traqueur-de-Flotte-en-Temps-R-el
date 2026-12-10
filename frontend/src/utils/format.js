const HEURE = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

const HEURE_MINUTE = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' })

const JOUR_MOIS = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit' })

const DATE_LONGUE = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

const aDate = (valeur) => (valeur instanceof Date ? valeur : valeur ? new Date(valeur) : null)

/** 15:24:03 */
export function formaterHeure(valeur) {
  const date = aDate(valeur)
  return date ? HEURE.format(date) : '—'
}

/** 15:24 */
export function formaterHeureMinute(valeur) {
  const date = aDate(valeur)
  return date ? HEURE_MINUTE.format(date) : '—'
}

/** 21/11 à 17:40 */
export function formaterJourHeure(valeur) {
  const date = aDate(valeur)
  return date ? `${JOUR_MOIS.format(date)} à ${HEURE_MINUTE.format(date)}` : '—'
}

/** « Aujourd'hui », « Hier » ou « lundi 21 novembre ». */
export function formaterJour(valeur) {
  const date = aDate(valeur)
  if (!date) return '—'
  const aujourdHui = new Date()
  const hier = new Date()
  hier.setDate(aujourdHui.getDate() - 1)
  if (date.toDateString() === aujourdHui.toDateString()) return 'Aujourd’hui'
  if (date.toDateString() === hier.toDateString()) return 'Hier'
  const texte = DATE_LONGUE.format(date)
  return texte.charAt(0).toUpperCase() + texte.slice(1)
}

export function estAujourdHui(valeur) {
  const date = aDate(valeur)
  return !!date && date.toDateString() === new Date().toDateString()
}

/** 49.4290, 2.8420 */
export function formaterCoordonnees(latitude, longitude) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return '—'
  return `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`
}

/** 38 km/h */
export function formaterVitesse(kmh) {
  return Number.isFinite(kmh) ? `${Math.round(kmh)} km/h` : '—'
}

/** « 2 s », « 3 min », « 1 h 05 » */
export function formaterDuree(millisecondes) {
  if (!Number.isFinite(millisecondes) || millisecondes < 0) return '—'
  const secondes = Math.floor(millisecondes / 1000)
  if (secondes < 60) return `${secondes} s`
  const minutes = Math.floor(secondes / 60)
  if (minutes < 60) return `${minutes} min`
  const heures = Math.floor(minutes / 60)
  return `${heures} h ${String(minutes % 60).padStart(2, '0')}`
}

/** 2 km ou 850 m */
export function formaterDistance(metres) {
  if (!Number.isFinite(metres)) return '—'
  return metres >= 1000 ? `${(metres / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} km` : `${Math.round(metres)} m`
}
