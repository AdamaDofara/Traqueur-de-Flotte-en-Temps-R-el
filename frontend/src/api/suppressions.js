import { getAlertesFlotte } from './alertes.js'
import { getVehicule, getVehiculesFlotte } from './vehicules.js'

// Ce qu'emporte une suppression côté back (option A) :
// - véhicule : ses alertes ; le compte du conducteur est conservé ;
// - flotte : ses véhicules et leurs alertes ; les conducteurs sont dissociés, leurs comptes conservés.

/** → { vehicules, alertes, conducteurs } (nombres) */
export async function resumerSuppressionFlotte(flotteId) {
  const [vehicules, alertes] = await Promise.all([getVehiculesFlotte(flotteId), getAlertesFlotte(flotteId)])
  return {
    vehicules: vehicules.length,
    alertes: alertes.length,
    conducteurs: vehicules.filter((vehicule) => vehicule.conducteurId != null).length,
  }
}

/** → { immatriculation, alertes (nombre), conducteur: { id, prenom, nom } | null } */
export async function resumerSuppressionVehicule(vehiculeId) {
  const vehicule = await getVehicule(vehiculeId)
  const alertes = await getAlertesFlotte(vehicule.flotteId)
  return {
    immatriculation: vehicule.immatriculation,
    alertes: alertes.filter((alerte) => alerte.vehiculeId === vehicule.id).length,
    conducteur:
      vehicule.conducteurId == null
        ? null
        : { id: vehicule.conducteurId, prenom: vehicule.conducteurPrenom, nom: vehicule.conducteurNom },
  }
}

function compter(nombre, singulier, pluriel) {
  return `${nombre} ${nombre > 1 ? pluriel : singulier}`
}

/** Phrases à afficher dans la confirmation de suppression d'une flotte. */
export function phrasesSuppressionFlotte({ vehicules, alertes, conducteurs }) {
  const phrases = [
    vehicules === 0
      ? 'Aucun véhicule dans cette flotte.'
      : `${compter(vehicules, 'véhicule sera supprimé', 'véhicules seront supprimés')}.`,
    alertes === 0
      ? 'Aucune alerte enregistrée.'
      : `${compter(alertes, 'alerte sera supprimée', 'alertes seront supprimées')}.`,
  ]
  if (conducteurs > 0) {
    phrases.push(
      `${compter(conducteurs, 'conducteur sera dissocié', 'conducteurs seront dissociés')} ; ${
        conducteurs > 1 ? 'leurs comptes sont conservés' : 'son compte est conservé'
      }.`,
    )
  }
  return phrases
}

/** Phrases à afficher dans la confirmation de suppression d'un véhicule. */
export function phrasesSuppressionVehicule({ alertes, conducteur }) {
  const phrases = [
    alertes === 0
      ? 'Aucune alerte enregistrée pour ce véhicule.'
      : `${compter(alertes, 'alerte sera supprimée', 'alertes seront supprimées')}.`,
  ]
  if (conducteur) {
    const nom = [conducteur.prenom, conducteur.nom].filter(Boolean).join(' ') || 'Le conducteur'
    phrases.push(`${nom} sera dissocié ; son compte est conservé.`)
  }
  return phrases
}
