import { useId, useState } from 'react'
import Icon from '../Icon.jsx'
import styles from './Champ.module.css'

/**
 * Champ de formulaire avec label, aide et message d'erreur reliés par aria-describedby.
 * Pour un mot de passe, ajoute un bouton afficher / masquer.
 */
export default function Champ({
  label,
  facultatif = false,
  aide,
  erreur,
  type = 'text',
  className,
  actionLabel,
  ...props
}) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  const idAide = aide ? `${id}-aide` : undefined
  const idErreur = erreur ? `${id}-erreur` : undefined
  const estMotDePasse = type === 'password'

  return (
    <div className={[styles.champ, className].filter(Boolean).join(' ')}>
      <div className={styles.entete}>
        <label htmlFor={id} className={styles.label}>
          {label}
          {facultatif && <span className={styles.facultatif}> (facultatif)</span>}
        </label>
        {actionLabel}
      </div>
      <div className={styles.saisie}>
        <input
          id={id}
          type={estMotDePasse && visible ? 'text' : type}
          className={styles.input}
          aria-invalid={erreur ? true : undefined}
          aria-describedby={[idErreur, idAide].filter(Boolean).join(' ') || undefined}
          {...props}
        />
        {estMotDePasse && (
          <button
            type="button"
            className={styles.oeil}
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            aria-pressed={visible}
          >
            <Icon nom={visible ? 'oeilBarre' : 'oeil'} taille={20} />
          </button>
        )}
      </div>
      {erreur && (
        <p id={idErreur} className={styles.erreur}>
          {erreur}
        </p>
      )}
      {aide && (
        <p id={idAide} className={styles.aide}>
          {aide}
        </p>
      )}
    </div>
  )
}
