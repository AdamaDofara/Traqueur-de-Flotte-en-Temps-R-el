import { NavLink } from 'react-router-dom'
import Icon from './Icon.jsx'
import styles from './BottomNav.module.css'

/**
 * Barre d'onglets mobile.
 * items : [{ to, libelle, icone, end?, pastille? }] — `pastille` affiche un point orange (alerte en cours).
 */
export default function BottomNav({ items, label = 'Navigation principale' }) {
  return (
    <nav className={styles.nav} aria-label={label}>
      <ul className={styles.liste}>
        {items.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) => [styles.lien, isActive && styles.actif].filter(Boolean).join(' ')}
            >
              <span className={styles.icone}>
                <Icon nom={item.icone} taille={26} />
                {item.pastille && <span className={styles.pastille} aria-hidden="true" />}
              </span>
              <span>{item.libelle}</span>
              {item.pastille && <span className="sr-only"> (alerte en cours)</span>}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
