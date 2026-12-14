import { useEffect, useState } from 'react'
import { Link, matchPath, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { getAlertesFlotte } from '../api/alertes.js'
import { getFlottes } from '../api/flottes.js'
import { initiales, nomComplet } from '../auth/roles.js'
import { useAuth } from '../auth/useAuth.js'
import Icon from '../components/Icon.jsx'
import { connecterStomp } from '../realtime/stompClient.js'
import { MODE_SIMULE } from '../realtime/mode.js'
import styles from './GestionnaireLayout.module.css'

const pages = [
  ['Carte en direct', '/gestion/carte/:flotteId', 'epingle'],
  ['Véhicules', '/gestion/vehicules/:flotteId', 'camion'],
  ['Conducteurs', '/gestion/conducteurs', 'profil'],
  ['Zone autorisée', '/gestion/flottes/:flotteId/modifier', 'zone'],
  ['Alertes', '/gestion/alertes', 'cloche'],
]

export default function GestionnaireLayout() {
  const { utilisateur, deconnecter } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [liste, setListe] = useState(null)
  const [revision, setRevision] = useState(0)
  const [revisionAlertes, setRevisionAlertes] = useState(0)
  const [selection, setSelection] = useState('')
  const [historique, setHistorique] = useState(null)
  const flottes = liste?.flottes ?? []
  const ids = flottes.map(({ id }) => id).join(',')
  const route = pages.find(([, chemin]) => chemin.includes(':flotteId') && matchPath(chemin, pathname))
  const idRoute = route ? matchPath(route[1], pathname).params.flotteId : ''
  const id = idRoute || (flottes.some((flotte) => String(flotte.id) === selection) ? selection : String(flottes[0]?.id ?? ''))

  useEffect(() => {
    let actif = true
    getFlottes().then(
      (flottesRecues) => { if (actif) setListe({ flottes: flottesRecues }) },
      (erreur) => { if (actif) setListe({ erreur }) },
    )
    return () => { actif = false }
  }, [pathname, revision])

  useEffect(() => {
    if (!ids || MODE_SIMULE) return undefined
    let actif = true
    const actualiser = () => { if (actif) setRevisionAlertes((valeur) => valeur + 1) }
    const fermer = connecterStomp({
      abonnements: ids.split(',').map((flotteId) => ({
        destination: `/topic/flottes/${flotteId}/alertes`,
        surMessage: (alerte) => {
          if (alerte?.type === 'OUVERTE' || alerte?.type === 'CLOTUREE') actualiser()
        },
      })),
      surStatut: (statut) => { if (statut === 'connecte') actualiser() },
    })
    return () => { actif = false; fermer() }
  }, [ids])

  useEffect(() => {
    if (!ids) return undefined
    let actif = true
    Promise.all(ids.split(',').map(async (flotteId) => {
      const alertes = await getAlertesFlotte(flotteId)
      return alertes.map((alerte) => ({ ...alerte, flotteId: alerte.flotteId ?? Number(flotteId) }))
    })).then(
      (groupes) => { if (actif) setHistorique({ ids, alertes: groupes.flat() }) },
      (erreur) => { if (actif) setHistorique({ ids, erreur }) },
    )
    return () => { actif = false }
  }, [ids, revisionAlertes])

  const alertes = historique?.ids === ids ? historique?.alertes : undefined
  const ouvertes = alertes?.filter((alerte) => !alerte.horodatageEntree).length

  return (
    <div className={styles.espace}>
      <aside className={styles.menu} aria-label="Espace gestionnaire">
        <Link to="/gestion" className={styles.marque}>
          <span className={styles.logo} aria-hidden="true" />
          <span>Traqueur<br />de flotte</span>
        </Link>
        <span className={styles.role}><Icon nom="profil" taille={16} /> Gestionnaire</span>
        <label className={styles.selecteur}>
          <span>Flotte</span>
          <select value={id} disabled={!flottes.length} onChange={(event) => {
            const suivante = event.target.value
            setSelection(suivante)
            if (route) navigate(route[1].replace(':flotteId', suivante))
          }}>
            {!flottes.some((flotte) => String(flotte.id) === id) && <option value={id}>{id ? 'Flotte indisponible' : 'Aucune flotte'}</option>}
            {flottes.map((flotte) => <option key={flotte.id} value={flotte.id}>{flotte.nom}</option>)}
          </select>
        </label>
        <nav className={styles.navigation} aria-label="Navigation gestionnaire">
          <NavLink to="/gestion" end><Icon nom="grille" taille={19} />Tableau de bord</NavLink>
          {pages.map(([nom, chemin, icone]) => chemin.includes(':flotteId') && !id ? (
            <span className={styles.indisponible} key={chemin}><Icon nom={icone} taille={19} />{nom}</span>
          ) : (
            <NavLink key={chemin} to={chemin.replace(':flotteId', id)}>
              <Icon nom={icone} taille={19} />{nom}
              {nom === 'Alertes' && ouvertes > 0 && <span className={styles.badge}>{ouvertes}</span>}
            </NavLink>
          ))}
          <NavLink to="/gestion/profil"><Icon nom="profil" taille={19} />Mon profil</NavLink>
        </nav>
        <div className={styles.compte}>
          <div className={styles.identite}>
            <span className={styles.avatar} aria-hidden="true">{initiales(utilisateur)}</span>
            <span><strong>{nomComplet(utilisateur)}</strong><small>Gestionnaire</small></span>
          </div>
          <div className={styles.liensCompte}>
            <button type="button" onClick={deconnecter}>
              <Icon nom="deconnexion" taille={20} />
              Se déconnecter
            </button>
          </div>
        </div>
      </aside>

      <div className={styles.contenu}>
        <Outlet context={{
          liste, alertes: ids ? alertes : [], erreurAlertes: historique?.ids === ids ? historique?.erreur : null,
          rafraichirMenu: () => setRevision((valeur) => valeur + 1),
          rafraichirAlertes: () => setRevisionAlertes((valeur) => valeur + 1),
        }} />
      </div>
    </div>
  )
}


