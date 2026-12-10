import { useEffect, useState } from 'react'
import { Link, matchPath, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { getFlottes } from '../api/flottes.js'
import { initiales, nomComplet } from '../auth/roles.js'
import { useAuth } from '../auth/useAuth.js'
import Icon from '../components/Icon.jsx'
import styles from './GestionnaireLayout.module.css'

const onglets = [
  ['Flottes', '/gestion/flottes/:flotteId', 'camion'],
  ['Véhicules', '/gestion/vehicules/:flotteId', 'voiture'],
  ['Carte', '/gestion/carte/:flotteId', 'epingle'],
  ['Zones', '/gestion/flottes/:flotteId/modifier', 'zone'],
  ['Journal des alertes', '/gestion/alertes/:flotteId', 'cloche'],
]

export default function GestionnaireLayout() {
  const { utilisateur, deconnecter } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [flottes, setFlottes] = useState([])
  const [revision, setRevision] = useState(0)
  const [derniereFlotte, setDerniereFlotte] = useState('')
  const creation = pathname === '/gestion/flottes/nouvelle'
  const route = creation ? null : onglets.find(([, chemin]) => matchPath(chemin, pathname))
  const flotteId = route ? matchPath(route[1], pathname).params.flotteId : ''
  const idMenu = flotteId || (flottes.some((flotte) => String(flotte.id) === derniereFlotte)
    ? derniereFlotte : flottes.length === 1 ? String(flottes[0].id) : '')
  const flotteSelectionnee = flottes.find((flotte) => String(flotte.id) === flotteId)

  useEffect(() => {
    let actif = true
    getFlottes().then(
      (liste) => { if (actif) setFlottes(liste) },
      () => { if (actif) setFlottes([]) },
    )
    return () => { actif = false }
  }, [pathname, revision])

  useEffect(() => {
    if (flotteId) setDerniereFlotte(flotteId)
  }, [flotteId])

  return (
    <div className={styles.espace}>
      <aside className={styles.menu} aria-label="Espace gestionnaire">
        <Link to="/gestion" className={styles.marque}>
          <svg width="30" height="36" viewBox="0 0 32 40" aria-hidden="true">
            <path fill="white" d="M16 1a15 15 0 0 0-15 15c0 9 15 23 15 23s15-14 15-23A15 15 0 0 0 16 1Z" />
            <path fill="#101b2c" d="m8 14 2-5h12l2 5 2 2v7h-3v-2H9v2H6v-7l2-2Zm3-3-1 4h12l-1-4H11Zm-2 6v2h3v-2H9Zm11 0v2h3v-2h-3Z" />
          </svg>
          <span>Traqueur de flotte</span>
        </Link>
        <span className={styles.role}><Icon nom="profil" taille={16} /> Gestionnaire</span>
        <nav className={styles.navigation} aria-label="Navigation gestionnaire">
          <NavLink to="/gestion" end><Icon nom="grille" taille={19} />Tableau de bord</NavLink>
          {onglets.map(([nom, chemin, icone]) => idMenu ? (
            <NavLink key={nom} to={chemin.replace(':flotteId', idMenu)} end><Icon nom={icone} taille={19} />{nom}</NavLink>
          ) : nom === 'Flottes' ? (
            <Link key={nom} to="/gestion#mes-flottes"><Icon nom={icone} taille={19} />{nom}</Link>
          ) : (
            <Link key={nom} to={`/gestion?ouvrir=${encodeURIComponent(chemin)}#mes-flottes`}><Icon nom={icone} taille={19} />{nom}</Link>
          ))}
          <NavLink to="/gestion/conducteurs"> <Icon nom="volant" taille={19} />Conducteurs</NavLink>
          <NavLink to="/gestion/profil"><Icon nom="profil" taille={19} />Mon profil</NavLink>
        </nav>
        <div className={styles.compte}>
          <Link to="/gestion/profil" className={styles.lienCompte}>
            <span className={styles.avatar} aria-hidden="true">{initiales(utilisateur)}</span>
            <span className={styles.nomCompte}>
              <strong>{nomComplet(utilisateur)}</strong>
              <span>Gestionnaire</span>
            </span>
          </Link>
          <button type="button" onClick={deconnecter}>
            <Icon nom="deconnexion" taille={19} />
            Se déconnecter
          </button>
        </div>
      </aside>

      <div className={styles.contenu}>
        {flotteId && flotteSelectionnee && flottes.length > 1 && (
          <div className={styles.contexte}>
            <label>
              Flotte
              <select value={flotteId} onChange={(event) => {
                navigate(route[1].replace(':flotteId', event.target.value))
              }}>
                {flottes.map((flotte) => <option key={flotte.id} value={flotte.id}>{flotte.nom}</option>)}
              </select>
            </label>
          </div>
        )}
        <Outlet context={() => setRevision((valeur) => valeur + 1)} />
      </div>
    </div>
  )
}


