import { useEffect, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { getAlertesFlotte } from '../api/alertes.js'
import { getFlottes } from '../api/flottes.js'
import { messageErreur } from '../api/client.js'
import { Chargement, ErreurBloc, EtatVide } from '../components/ui/Etats.jsx'
import SuppressionFlotteDialog from '../components/SuppressionFlotteDialog.jsx'
import Icon from '../components/Icon.jsx'
import styles from './TableauDeBordGestionnaire.module.css'

const destinations = {
  '/gestion/vehicules/:flotteId': 'Véhicules',
  '/gestion/carte/:flotteId': 'Carte',
  '/gestion/flottes/:flotteId/modifier': 'Zones',
  '/gestion/alertes/:flotteId': 'Journal des alertes',
}
const formatNombre = new Intl.NumberFormat('fr-FR')

function Compteur({ titre, valeur, icone, tonalite, badge }) {
  return (
    <div className={styles.indicateur}>
      <span className={styles[tonalite]}><Icon nom={icone} taille={24} /></span>
      <dl>
        <dt>{titre}</dt>
        <dd>{valeur}{badge && <small className={styles[tonalite]}>{badge}</small>}</dd>
      </dl>
    </div>
  )
}

const raccourcis = [
  ['/gestion/vehicules/:flotteId', 'voiture', 'bleu', 'Consulter et gérer les véhicules'],
  ['/gestion/alertes/:flotteId', 'cloche', 'orange', 'Consulter les sorties et les retours en zone'],
]

function AccesRapides({ flottes }) {
  if (!flottes.length) return null
  return (
    <section className={styles.panneau} aria-labelledby="titre-acces-rapides">
      <h2 id="titre-acces-rapides">Accès rapides</h2>
      <div className={styles.raccourcis}>
        {raccourcis.map(([chemin, icone, tonalite, description]) => (
          <Link className={styles.raccourci} key={chemin} to={flottes.length === 1
            ? chemin.replace(':flotteId', flottes[0].id)
            : `/gestion?ouvrir=${encodeURIComponent(chemin)}#mes-flottes`}>
            <span className={styles[tonalite]}><Icon nom={icone} taille={22} /></span>
            <span><strong>{destinations[chemin]}</strong><small>{description}</small></span>
            <Icon nom="chevronDroite" taille={18} />
          </Link>
        ))}
      </div>
    </section>
  )
}

export default function TableauDeBordGestionnaire() {
  const [params] = useSearchParams()
  const rafraichirMenu = useOutletContext()
  const demande = params.get('ouvrir')
  const cible = Object.hasOwn(destinations, demande) ? demande : null
  const [tentative, setTentative] = useState(0)
  const [resultat, setResultat] = useState(null)
  const [alertes, setAlertes] = useState(null)
  const [flotteASupprimer, setFlotteASupprimer] = useState(null)
  const [confirmation, setConfirmation] = useState('')
  const recharger = () => setTentative((valeur) => valeur + 1)

  useEffect(() => {
    let actif = true
    getFlottes().then(
      (flottes) => { if (actif) setResultat({ tentative, flottes }) },
      (erreur) => { if (actif) setResultat({ tentative, erreur: messageErreur(erreur) }) },
    )
    return () => { actif = false }
  }, [tentative])

  useEffect(() => {
    if (resultat?.tentative !== tentative || resultat.erreur) return undefined
    let actif = true
    Promise.all(resultat.flottes.map((flotte) => getAlertesFlotte(flotte.id))).then(
      (listes) => {
        if (actif) setAlertes({
          tentative,
          total: listes.flat().filter((alerte) => !alerte.horodatageEntree).length,
        })
      },
      () => { if (actif) setAlertes({ tentative, total: null }) },
    )
    return () => { actif = false }
  }, [resultat, tentative])

  const alertesOuvertes = alertes?.tentative === tentative ? alertes.total : null
  const chargement = resultat?.tentative !== tentative
  const flottes = resultat?.flottes ?? []
  const total = flottes.reduce((somme, flotte) => somme + flotte.nombreVehicules, 0)
  const actifs = flottes.reduce((somme, flotte) => somme + flotte.nombreVehiculesActifs, 0)

  return (
    <main className={styles.page}>
      <header className={styles.entete}>
        <h1>Tableau de bord</h1>
        {!chargement && !resultat.erreur && flottes.length < 2 && (
          <Link className={styles.primaire} to="/gestion/flottes/nouvelle">Créer une flotte</Link>
        )}
      </header>
      {confirmation && <p role="status">{confirmation}</p>}
      {chargement ? <Chargement texte="Chargement des flottes…" /> : resultat.erreur ? (
        <ErreurBloc message={resultat.erreur} onReessayer={recharger} />
      ) : (
        <>
          <div className={styles.cartesIndicateurs}>
            <Compteur titre="Véhicules (total)" valeur={total} icone="voiture" tonalite="bleu" />
            <Compteur titre="Véhicules actifs" valeur={actifs} icone="voiture" tonalite="vert"
              badge={total > 0 ? `${Math.round(actifs * 100 / total)} %` : null} />
            <Compteur titre="Alertes de zone ouvertes" valeur={alertesOuvertes ?? '—'}
              icone="epingle" tonalite="orange" />
            <Compteur titre="Flottes" valeur={flottes.length} icone="camion" tonalite="bleu" />
          </div>
          <section id="mes-flottes" className={styles.panneau}>
            <h2>Mes flottes</h2>
            {cible && flottes.length > 0 && <p>Choisissez une flotte pour ouvrir {destinations[cible]}.</p>}
            {flottes.length === 0 ? <EtatVide titre="Vous n’avez pas encore de flotte" /> : (
              <div className={styles.tableau}>
                <table>
                  <thead><tr>
                    <th scope="col">Flotte</th><th scope="col">Zone</th>
                    <th scope="col">Véhicules</th><th scope="col">Actifs</th><th scope="col">Actions</th>
                  </tr></thead>
                  <tbody>
                    {flottes.map((flotte) => {
                      const suivi = `/gestion/flottes/${flotte.id}`
                      return (
                        <tr key={flotte.id}>
                          <th scope="row"><Link className={styles.nomFlotte} to={suivi}><Icon nom="camion" taille={19} />{flotte.nom}</Link></th>
                          <td><span className={styles.zoneTableau}><Icon nom="zone" taille={18} />{flotte.rayonMetres > 0 ? `${formatNombre.format(flotte.rayonMetres)} m` : 'Non définie'}</span></td>
                          <td>{flotte.nombreVehicules}</td>
                          <td><span className={styles.badgeActif}>{flotte.nombreVehiculesActifs}</span></td>
                          <td>
                            <div className={styles.actions}>
                              <Link className={styles.primaire} to={cible ? cible.replace(':flotteId', flotte.id) : suivi}>
                                {cible ? `Ouvrir · ${destinations[cible]}` : 'Ouvrir la flotte'}
                              </Link>
                              <details className={styles.options}>
                                <summary aria-label={`Actions pour ${flotte.nom}`}>⋯</summary>
                                <Link to={`${suivi}/modifier`}>Modifier</Link>
                                <button type="button" onClick={(event) => {
                                  event.currentTarget.closest('details').open = false
                                  setFlotteASupprimer(flotte)
                                }}>Supprimer</button>
                              </details>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <AccesRapides flottes={flottes} />
        </>
      )}
      {flotteASupprimer && (
        <SuppressionFlotteDialog flotte={flotteASupprimer} onAnnuler={() => setFlotteASupprimer(null)}
          onSupprimee={() => {
            setConfirmation(`La flotte « ${flotteASupprimer.nom} » a été supprimée.`)
            setFlotteASupprimer(null)
            recharger()
            rafraichirMenu()
          }} />
      )}
    </main>
  )
}


