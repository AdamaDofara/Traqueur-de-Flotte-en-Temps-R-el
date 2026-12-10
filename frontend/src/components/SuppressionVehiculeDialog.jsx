import { useState } from 'react'
import { messageErreur } from '../api/client.js'
import { phrasesSuppressionVehicule, resumerSuppressionVehicule } from '../api/suppressions.js'
import { supprimerVehicule } from '../api/vehicules.js'
import ConfirmDialog from './ConfirmDialog.jsx'
import { useResume } from './useResume.js'

/**
 * Confirmation de suppression d'un véhicule, avec le nombre d'alertes supprimées
 * et le conducteur dissocié. Rendue seulement quand elle doit être affichée.
 *
 * @param vehicule     { id, immatriculation }
 * @param onAnnuler    fermeture sans suppression
 * @param onSupprime   appelé après la suppression
 */
export default function SuppressionVehiculeDialog({ vehicule, onAnnuler, onSupprime }) {
  const resume = useResume(vehicule.id, resumerSuppressionVehicule)
  const [envoi, setEnvoi] = useState({ enCours: false, erreur: null })

  async function confirmer() {
    setEnvoi({ enCours: true, erreur: null })
    try {
      await supprimerVehicule(vehicule.id)
      onSupprime?.()
    } catch (erreur) {
      setEnvoi({ enCours: false, erreur: messageErreur(erreur, 'Le véhicule n’a pas pu être supprimé.') })
    }
  }

  return (
    <ConfirmDialog
      titre={
        <>
          Supprimer le véhicule <span className="mono">{vehicule.immatriculation}</span> ?
        </>
      }
      consequences={resume.valeur ? phrasesSuppressionVehicule(resume.valeur) : []}
      libelleConfirmer="Supprimer le véhicule"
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
