import { useAuth } from '../auth/useAuth.js'
import styles from './EspaceAVenir.module.css'

/** Page d'attente pour les espaces pas encore développés. */
export default function EspaceAVenir({ titre }) {
  const { deconnecter } = useAuth()
  return (
    <main className={styles.page}>
      <h1>{titre}</h1>
      <p>Cet espace sera disponible prochainement.</p>
      <button type="button" className={styles.bouton} onClick={deconnecter}>
        Se déconnecter
      </button>
    </main>
  )
}
