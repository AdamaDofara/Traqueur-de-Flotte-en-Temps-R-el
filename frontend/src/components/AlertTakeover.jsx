import { useEffect, useId, useRef } from 'react'
import { formaterHeure, formaterHeureMinute, formaterVitesse } from '../utils/format.js'
import Icon from './Icon.jsx'
import styles from './AlertTakeover.module.css'

const MOTIF_VIBRATION = [400, 150, 400]

/**
 * Alerte de sortie de zone côté conducteur.
 * - plein écran (reduit = false) : panneau orange, « J'ai compris » le réduit ;
 * - réduit : bandeau orange persistant, un clic le rouvre.
 *
 * @param alerte   { alerteId, horodatage, immatriculation, vitesseKmh? }
 * @param children contenu affiché sous le panneau en plein écran (carte de la position)
 * @param vibrer   fait vibrer le téléphone à chaque nouvelle alerte (navigator.vibrate)
 */
export default function AlertTakeover({
  alerte,
  reduit = false,
  onCompris,
  onAgrandir,
  vibrer = true,
  titre = 'Vous avez quitté la zone autorisée',
  children,
}) {
  const id = useId()
  const bouton = useRef(null)
  const dialogue = useRef(null)
  const alerteId = alerte?.alerteId

  // Vibration à l'arrivée d'une nouvelle alerte, si le navigateur la permet.
  useEffect(() => {
    if (!vibrer || alerteId == null) return
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(MOTIF_VIBRATION)
    }
  }, [alerteId, vibrer])

  // Le focus va sur « J'ai compris » à l'ouverture.
  useEffect(() => {
    if (!reduit) bouton.current?.focus()
  }, [reduit, alerteId])

  if (!alerte) return null

  if (reduit) {
    return (
      <button type="button" className={styles.bandeau} onClick={onAgrandir}>
        <Icon nom="alerte" taille={22} />
        <span className={styles.texteBandeau}>
          <strong>Hors zone depuis {formaterHeureMinute(alerte.horodatage)}</strong>
          <span>Revenez dans la zone autorisée</span>
        </span>
        <span className={styles.voir}>Voir</span>
      </button>
    )
  }

  // Le focus reste dans le dialogue ; Échap équivaut à « J'ai compris ».
  function gererClavier(evenement) {
    if (evenement.key === 'Escape') {
      evenement.preventDefault()
      onCompris?.()
      return
    }
    if (evenement.key !== 'Tab') return
    const focusables = dialogue.current?.querySelectorAll(
      'button, a[href], [tabindex]:not([tabindex="-1"])',
    )
    if (!focusables?.length) return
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
    <div
      ref={dialogue}
      className={styles.ecran}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={`${id}-titre`}
      aria-describedby={`${id}-texte`}
      onKeyDown={gererClavier}
    >
      <section className={styles.panneau}>
        <span className={styles.pictogramme}>
          <Icon nom="alerte" taille={30} />
        </span>
        <p className={styles.surtitre}>Sortie de zone · {formaterHeure(alerte.horodatage)}</p>
        <h2 id={`${id}-titre`} className={styles.titre}>
          {titre}
        </h2>
        <dl className={styles.details}>
          <div>
            <dt>Véhicule</dt>
            <dd className="mono">{alerte.immatriculation ?? '—'}</dd>
          </div>
          <div>
            <dt>Vitesse</dt>
            <dd>{formaterVitesse(alerte.vitesseKmh)}</dd>
          </div>
        </dl>
        <p id={`${id}-texte`} className={styles.texte}>
          Votre gestionnaire a été prévenu. Revenez dans la zone dès que possible.
        </p>
        <button ref={bouton} type="button" className={styles.compris} onClick={onCompris}>
          J’ai compris
        </button>
      </section>
      {children && <div className={styles.suite}>{children}</div>}
    </div>
  )
}
