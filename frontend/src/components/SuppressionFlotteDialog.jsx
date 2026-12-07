import { useState } from 'react'
import { messageErreur } from '../api/client.js'
import { supprimerFlotte } from '../api/flottes.js'
import { phrasesSuppressionFlotte, resumerSuppressionFlotte } from '../api/suppressions.js'
import ConfirmDialog from './ConfirmDialog.jsx'
import { useResume } from './useResume.js'

/**
 * Confirmation de suppression d'une flotte, avec ce qu'elle emporte (véhicules, alertes,
 * conducteurs dissociés). Rendue seulement quand elle doit être affichée.
 *
 * @param flotte       { id, nom }
 * @param onAnnuler    fermeture sans suppression
 * @param onSupprimee  appelé après la suppression (recharger la liste…)
 */
export default function SuppressionFlotteDialog({ flotte, onAnnuler, onSupprimee }) {
  const resume = useResume(flotte.id, resumerSuppressionFlotte)
  const [envoi, setEnvoi] = useState({ enCours: false, erreur: null })

  async function confirmer() {
    setEnvoi({ enCours: true, erreur: null })
    try {
      await supprimerFlotte(flotte.id)
      onSupprimee?.()
    } catch (erreur) {
      setEnvoi({ enCours: false, erreur: messageErreur(erreur, 'La flotte n’a pas pu être supprimée.') })
    }
  }

  return (
    <ConfirmDialog
      titre={`Supprimer la flotte « ${flotte.nom} » ?`}
      consequences={resume.valeur ? phrasesSuppressionFlotte(resume.valeur) : []}
      libelleConfirmer="Supprimer la flotte"
      chargement={envoi.enCours}
      confirmationImpossible={!resume.valeur}
      erreur={envoi.erreur ?? resume.erreur}
      onConfirmer={confirmer}
      onAnnuler={onAnnuler}
    >
      <p>{resume.valeur || resume.erreur ? 'Cette action est définitive.' : 'Calcul de ce qui sera supprimé…'}</p>
    </ConfirmDialog>
  )
}
