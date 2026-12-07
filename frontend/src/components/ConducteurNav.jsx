import { useState } from 'react'
import { Link } from 'react-router-dom'
import { initiales, nomComplet } from '../auth/roles.js'
import { useAuth } from '../auth/useAuth.js'
import Icon from './Icon.jsx'
import styles from './ConducteurNav.module.css'

const LIENS = [
  { id: 'accueil', to: '/conducteur', libelle: 'Tableau de bord', icone: 'grille' },
  { id: 'alertes', to: '/conducteur/alertes', libelle: 'Mes alertes', icone: 'cloche' },
  { id: 'profil', to: '/conducteur/profil', libelle: 'Mon profil', icone: 'profil' },
]

/**
 * Menu latéral de l'espace conducteur (vert d'eau), sur le modèle de <Sidebar> du gestionnaire.
 *
 * @param active          'accueil' | 'alertes' | 'profil'
 * @param alertesEnCours  nombre d'alertes en cours, affiché en pastille orange sur « Mes alertes »
 */
export default function ConducteurNav({ active, alertesEnCours = 0 }) {
  const { utilisateur, deconnecter } = useAuth()
  const [deconnexion, setDeconnexion] = useState(false)

  async function seDeconnecter() {
    setDeconnexion(true)
    await deconnecter()
  }

  return (
    <nav className={styles.nav} aria-label="Espace conducteur">
      <div className={styles.haut}>
        <Link to="/conducteur" className={styles.logo}>
          <Icon nom="zone" taille={34} className={styles.logoIcone} />
          <span>
            Traqueur
            <br />
            de flotte
          </span>
        </Link>
        <span className={styles.badge}>
          <Icon nom="volant" taille={16} />
          Conducteur
        </span>
      </div>

      <ul className={styles.liens}>
        {LIENS.map((lien) => {
          const estActif = lien.id === active
          const pastille = lien.id === 'alertes' && alertesEnCours > 0
          return (
            <li key={lien.id}>
              <Link
                to={lien.to}
                className={[styles.lien, estActif && styles.lienActif].filter(Boolean).join(' ')}
                aria-current={estActif ? 'page' : undefined}
              >
                <Icon nom={lien.icone} taille={22} />
                <span className={styles.libelle}>{lien.libelle}</span>
                {pastille && (
                  <span className={styles.pastille}>
                    {alertesEnCours}
                    <span className="sr-only"> alerte{alertesEnCours > 1 ? 's' : ''} en cours</span>
                  </span>
                )}
              </Link>
            </li>
          )
        })}
      </ul>

      <div className={styles.bas}>
        <div className={styles.utilisateur}>
          <span className={styles.avatar} aria-hidden="true">
            {initiales(utilisateur)}
          </span>
          <span className={styles.identite}>
            <span className={styles.nom}>{nomComplet(utilisateur)}</span>
            <span className={styles.role}>Conducteur</span>
          </span>
        </div>
        <button type="button" className={styles.deconnexion} onClick={seDeconnecter} disabled={deconnexion}>
          <Icon nom="deconnexion" taille={20} />
          {deconnexion ? 'Déconnexion…' : 'Se déconnecter'}
        </button>
      </div>
    </nav>
  )
}
