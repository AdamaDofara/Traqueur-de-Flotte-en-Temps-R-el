import Icon from './Icon.jsx'
import styles from './AuthLayout.module.css'

/**
 * Mise en page des écrans d'accès (connexion, inscription) :
 * colonne gauche sombre avec l'illustration de zone, formulaire à droite (400 px max).
 */
export default function AuthLayout({ children }) {
  return (
    <div className={styles.page}>
      <aside className={styles.illustration} aria-hidden="true">
        <div className={styles.logo}>
          <Icon nom="zone" taille={32} />
          <span>Traqueur de flotte</span>
        </div>
        <svg className={styles.schema} viewBox="0 0 400 300">
          <line x1="20" y1="150" x2="380" y2="150" />
          <line x1="180" y1="10" x2="180" y2="290" />
          <circle cx="180" cy="150" r="110" />
          <rect x="132" y="92" width="16" height="16" rx="5" />
          <rect x="214" y="168" width="16" height="16" rx="5" />
          <rect x="168" y="188" width="16" height="16" rx="5" />
          <circle className={styles.halo} cx="318" cy="72" r="15" />
          <rect className={styles.horsZone} x="310" y="64" width="16" height="16" rx="5" />
        </svg>
        <div className={styles.accroche}>
          <p className={styles.titreAccroche}>Vos véhicules en direct, votre zone sous contrôle.</p>
          <p>
            Positions mises à jour toutes les 3 secondes et alerte immédiate au gestionnaire comme au
            conducteur dès qu'un véhicule sort de la zone autorisée.
          </p>
        </div>
      </aside>

      <main className={styles.colonneFormulaire}>
        <div className={styles.contenu}>{children}</div>
      </main>
    </div>
  )
}
