import { useEffect, useId, useRef } from 'react'
import Bouton from './ui/Bouton.jsx'
import Message from './ui/Message.jsx'
import styles from './ConfirmDialog.module.css'

/**
 * Fenêtre de confirmation modale. Elle est ouverte tant qu'elle est rendue :
 * `{aConfirmer && <ConfirmDialog … />}`.
 *
 * Le focus va sur « Annuler » à l'ouverture (action sans risque), reste dans la fenêtre
 * et revient à l'élément précédent à la fermeture. Échap annule, sauf pendant le traitement.
 *
 * @param titre          titre de la fenêtre
 * @param children       explication (facultative)
 * @param consequences   liste de phrases affichées sous l'explication (ce qui sera supprimé…)
 * @param libelleConfirmer / libelleAnnuler  textes des boutons
 * @param variante       variante du bouton de confirmation (danger par défaut)
 * @param chargement     traitement en cours : boutons désactivés, Échap sans effet
 * @param confirmationImpossible  désactive seulement le bouton de confirmation
 * @param erreur         message affiché en cas d'échec
 */
export default function ConfirmDialog({
  titre,
  children,
  consequences = [],
  libelleConfirmer = 'Confirmer',
  libelleAnnuler = 'Annuler',
  variante = 'danger',
  chargement = false,
  confirmationImpossible = false,
  erreur,
  onConfirmer,
  onAnnuler,
}) {
  const id = useId()
  const fenetre = useRef(null)
  const annuler = useRef(null)

  useEffect(() => {
    const precedent = document.activeElement
    annuler.current?.focus()
    return () => {
      if (precedent instanceof HTMLElement && precedent.isConnected) precedent.focus()
    }
  }, [])

  function gererClavier(evenement) {
    if (evenement.key === 'Escape') {
      evenement.preventDefault()
      if (!chargement) onAnnuler?.()
      return
    }
    if (evenement.key !== 'Tab') return
    const focusables = [...(fenetre.current?.querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])') ?? [])]
      .filter((element) => !element.disabled)
    if (!focusables.length) {
      evenement.preventDefault()
      return
    }
    const premier = focusables[0]
    const dernier = focusables[focusables.length - 1]
    if (evenement.shiftKey && document.activeElement === premier) {
      evenement.preventDefault()
      dernier.focus()
    } else if (!evenement.shiftKey && document.activeElement === dernier) {
      evenement.preventDefault()
      premier.focus()
    }
  }

  return (
    <div className={styles.fond}>
      <section
        ref={fenetre}
        className={styles.fenetre}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-titre`}
        aria-describedby={`${id}-texte`}
        aria-busy={chargement || undefined}
        onKeyDown={gererClavier}
      >
        <h2 id={`${id}-titre`} className={styles.titre}>
          {titre}
        </h2>

        <div id={`${id}-texte`} className={styles.texte}>
          {children}
          {consequences.length > 0 && (
            <ul className={styles.consequences}>
              {consequences.map((phrase) => (
                <li key={phrase}>{phrase}</li>
              ))}
            </ul>
          )}
        </div>

        {erreur && <Message type="erreur">{erreur}</Message>}

        <div className={styles.actions}>
          <Bouton ref={annuler} variante="secondaire" onClick={onAnnuler} disabled={chargement}>
            {libelleAnnuler}
          </Bouton>
          <Bouton
            variante={variante}
            onClick={onConfirmer}
            chargement={chargement}
            disabled={confirmationImpossible}
          >
            {libelleConfirmer}
          </Bouton>
        </div>
      </section>
    </div>
  )
}
