import { useEffect, useId, useRef } from 'react'
import { formaterHeure, formaterHeureMinute, formaterVitesse } from '../utils/format.js'
import Icon from './Icon.jsx'
import Bouton from './ui/Bouton.jsx'
import styles from './AlertTakeover.module.css'

const MOTIF_VIBRATION = [400, 150, 400]

/**
 * Alerte de sortie de zone côté conducteur.
 * - fenêtre modale centrée (reduit = false) : « J'ai compris » la ferme ;
 * - bandeau orange clair (reduit = true) en haut du contenu tant que l'alerte est en cours,
 *   avec un bouton pour rouvrir la fenêtre.
 *
 * @param alerte  { alerteId, horodatage, immatriculation, vitesseKmh? }
 * @param vibrer  vibration à chaque nouvelle alerte si le navigateur la permet (sans effet sur PC)
 */
export default function AlertTakeover({
  alerte,
  reduit = false,
  onCompris,
  onAgrandir,
  vibrer = true,
  titre = 'Vous avez quitté la zone autorisée',
}) {
  const id = useId()
  const bouton = useRef(null)
  const dialogue = useRef(null)
  const alerteId = alerte?.alerteId

  useEffect(() => {
    if (!vibrer || alerteId == null) return
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(MOTIF_VIBRATION)
    }
  }, [alerteId, vibrer])

  // Le focus va sur « J'ai compris » à l'ouverture, puis revient où il était à la fermeture.
  useEffect(() => {
    if (reduit) return undefined
    const precedent = document.activeElement
    bouton.current?.focus()
    return () => {
      if (precedent instanceof HTMLElement && precedent.isConnected) precedent.focus()
    }
  }, [reduit, alerteId])

  if (!alerte) return null

  if (reduit) {
    return (
      <div className={styles.bandeau} role="status">
        <Icon nom="alerte" taille={22} className={styles.iconeBandeau} />
        <p className={styles.texteBandeau}>
          <strong>Vous êtes hors de la zone autorisée depuis {formaterHeureMinute(alerte.horodatage)}</strong>
          <span>
            {alerte.immatriculation && <span className="mono">{alerte.immatriculation}</span>}
            {alerte.immatriculation && ' · '}Votre gestionnaire a été prévenu. Revenez dans la zone dès que possible.
          </span>
        </p>
        <button type="button" className={styles.voir} onClick={onAgrandir}>
          Voir l’alerte
        </button>
      </div>
    )
  }

  // Le focus reste dans la fenêtre ; Échap équivaut à « J'ai compris ».
  function gererClavier(evenement) {
    if (evenement.key === 'Escape') {
      evenement.preventDefault()
      onCompris?.()
      return
    }
    if (evenement.key !== 'Tab') return
    const focusables = dialogue.current?.querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])')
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
    <div className={styles.fond}>
      <section
        ref={dialogue}
        className={styles.fenetre}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-titre`}
        aria-describedby={`${id}-texte`}
        onKeyDown={gererClavier}
      >
        <div className={styles.entete}>
          <span className={styles.pictogramme}>
            <Icon nom="alerte" taille={28} />
          </span>
          <div>
            <p className={styles.surtitre}>Sortie de zone · {formaterHeure(alerte.horodatage)}</p>
            <h2 id={`${id}-titre`} className={styles.titre}>
              {titre}
            </h2>
          </div>
        </div>

        <dl className={styles.details}>
          <div>
            <dt>Heure</dt>
            <dd>{formaterHeure(alerte.horodatage)}</dd>
          </div>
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
          Votre gestionnaire a été prévenu. Revenez dans la zone autorisée dès que possible.
        </p>

        <div className={styles.actions}>
          <Bouton ref={bouton} variante="alerte" onClick={onCompris}>
            J’ai compris
          </Bouton>
        </div>
      </section>
    </div>
  )
}
