import styles from './EnTetePage.module.css'

/** En-tête des pages de bureau : petit texte de contexte, titre H1 et actions à droite. */
export default function EnTetePage({ surtitre, titre, children }) {
  return (
    <header className={styles.entete}>
      <div className={styles.titres}>
        {surtitre && <p className={styles.surtitre}>{surtitre}</p>}
        <h1 className={styles.titre}>{titre}</h1>
      </div>
      {children && <div className={styles.actions}>{children}</div>}
    </header>
  )
}
