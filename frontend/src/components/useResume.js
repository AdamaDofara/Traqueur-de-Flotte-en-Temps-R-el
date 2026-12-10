import { useEffect, useState } from 'react'
import { messageErreur } from '../api/client.js'

/**
 * Charge le résumé d'une suppression (ce qu'elle emporte) une fois par identifiant.
 * `charger` doit être stable (fonction importée). → { valeur, erreur }, valeur à null pendant le chargement.
 */
export function useResume(id, charger) {
  const [etat, setEtat] = useState({ id: null, valeur: null, erreur: null })

  useEffect(() => {
    let actif = true
    charger(id)
      .then((valeur) => actif && setEtat({ id, valeur, erreur: null }))
      .catch((erreur) =>
        actif && setEtat({ id, valeur: null, erreur: messageErreur(erreur, 'Impossible de calculer ce qui sera supprimé.') }),
      )
    return () => {
      actif = false
    }
  }, [id, charger])

  return etat.id === id ? etat : { valeur: null, erreur: null }
}
