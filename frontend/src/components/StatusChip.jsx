import Icon from './Icon.jsx'
import styles from './StatusChip.module.css'

const LIBELLES = {
  'dans-zone': 'Dans la zone',
  'hors-zone': 'Hors zone',
  'non-suivi': 'Non suivi',
  'sans-zone': 'Zone non définie',
  'en-direct': 'En direct',
  reconnexion: 'Reconnexion…',
  'hors-ligne': 'Hors ligne',
  'en-cours': 'En cours',
  conducteur: 'Conducteur',
  gestionnaire: 'Gestionnaire',
  administrateur: 'Administrateur',
}

// Statuts représentés par un point coloré ; les autres peuvent porter une icône.
const AVEC_POINT = new Set(['en-direct', 'reconnexion', 'hors-ligne', 'non-suivi'])

/**
 * Pastille de statut. `statut` choisit couleurs et libellé par défaut ;
 * `children` remplace le libellé, `icone` ajoute une icône (nom de <Icon>).
 */
export default function StatusChip({ statut, icone, children, taille = 'normale', className }) {
  return (
    <span
      className={[styles.chip, styles[statut], taille === 'petite' && styles.petite, className]
        .filter(Boolean)
        .join(' ')}
    >
      {AVEC_POINT.has(statut) && <span className={styles.point} aria-hidden="true" />}
      {icone && <Icon nom={icone} taille={taille === 'petite' ? 14 : 18} />}
      <span>{children ?? LIBELLES[statut] ?? statut}</span>
    </span>
  )
}
