import { Link, NavLink, Outlet } from 'react-router-dom'
import { initiales, nomComplet } from '../auth/roles.js'
import { useAuth } from '../auth/useAuth.js'
import Icon from '../components/Icon.jsx'
import styles from './AdminLayout.module.css'

const pages = [
  ['Supervision', '/admin', 'grille'],
  ['Carte en direct', '/admin/carte', 'epingle'],
  ['Toutes les alertes', '/admin/alertes', 'cloche'],
  ['Utilisateurs', '/admin/utilisateurs', 'profil'],
]

export default function AdminLayout() {
  const { utilisateur, deconnecter } = useAuth()
  return (
    <div className={styles.espace}>
      <aside className={styles.menu} aria-label="Espace administrateur">
        <Link className={styles.marque} to="/admin"><span className={styles.logo} aria-hidden="true" />Traqueur<br />de flotte</Link>
        <span className={styles.role}><Icon nom="profil" taille={16} /> Administrateur</span>
        <nav className={styles.navigation} aria-label="Navigation administrateur">
          {pages.map(([titre, chemin, icone]) => <NavLink key={chemin} to={chemin} end={chemin === '/admin'}><Icon nom={icone} taille={19} />{titre}</NavLink>)}
        </nav>
        <div className={styles.compte}>
          <span className={styles.avatar} aria-hidden="true">{initiales(utilisateur)}</span>
          <span><strong>{nomComplet(utilisateur)}</strong><small>Administrateur</small></span>
          <button type="button" onClick={deconnecter}>Se déconnecter</button>
        </div>
      </aside>
      <div className={styles.contenu}><Outlet /></div>
    </div>
  )
}