import Icon from '../Icon.jsx'
import Bouton from './Bouton.jsx'
import styles from './Etats.module.css'

/** Indicateur de chargement annoncé aux lecteurs d'écran. */
export function Chargement({ texte = 'Chargement…' }) {
  return (
    <div className={styles.chargement} role="status">
      <span className={styles.spinner} aria-hidden="true" />
      <span>{texte}</span>
    </div>
  )
}

/** Erreur bloquante avec bouton « Réessayer ». */
export function ErreurBloc({ titre = 'Impossible de charger les données', message, onReessayer }) {
  return (
    <div className={styles.bloc} role="alert">
      <span className={[styles.pictogramme, styles.erreur].join(' ')}>
        <Icon nom="alerte" taille={28} />
      </span>
      <h2 className={styles.titre}>{titre}</h2>
      {message && <p className={styles.texte}>{message}</p>}
      {onReessayer && (
        <Bouton variante="secondaire" onClick={onReessayer}>
          <Icon nom="recharger" taille={20} />
          Réessayer
        </Bouton>
      )}
    </div>
  )
}

/** État vide (liste vide, aucun véhicule…). */
export function EtatVide({ icone = 'zone', titre, children, action }) {
  return (
    <div className={styles.bloc}>
      <span className={styles.pictogramme}>
        <Icon nom={icone} taille={28} />
      </span>
      <h2 className={styles.titre}>{titre}</h2>
      {children && <div className={styles.texte}>{children}</div>}
      {action}
    </div>
  )
}
