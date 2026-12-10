import styles from './Bouton.module.css'

/** Bouton texte. variante : primaire | secondaire | danger | alerte. */
export default function Bouton({
  variante = 'primaire',
  pleineLargeur = false,
  chargement = false,
  className,
  children,
  disabled,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={[
        styles.bouton,
        styles[variante],
        pleineLargeur && styles.pleineLargeur,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      disabled={disabled || chargement}
      aria-busy={chargement || undefined}
      {...props}
    >
      {chargement && <span className={styles.spinner} aria-hidden="true" />}
      {children}
    </button>
  )
}
