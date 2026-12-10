import { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { lireDateUtc } from '../api/alertes.js'
import { messageErreur } from '../api/client.js'
import { useAuth } from '../auth/useAuth.js'
import Icon from '../components/Icon.jsx'
import SuppressionFlotteDialog from '../components/SuppressionFlotteDialog.jsx'
import { Chargement, ErreurBloc, EtatVide } from '../components/ui/Etats.jsx'
import styles from './TableauDeBordGestionnaire.module.css'

const nombre = new Intl.NumberFormat('fr-FR')
const heure = new Intl.DateTimeFormat('fr-FR', { timeStyle: 'medium' })

export default function TableauDeBordGestionnaire() {
  const { utilisateur } = useAuth()
  const { liste, alertes, erreurAlertes, rafraichirMenu, rafraichirAlertes } = useOutletContext()
  const [suppression, setSuppression] = useState(null)
  const [confirmation, setConfirmation] = useState('')
  if (!liste) return <Chargement texte="Chargement des flottes…" />
  if (liste.erreur) return <ErreurBloc message={messageErreur(liste.erreur)} onReessayer={rafraichirMenu} />

  const flottes = liste.flottes
  const total = flottes.reduce((somme, flotte) => somme + flotte.nombreVehicules, 0)
  const actifs = flottes.reduce((somme, flotte) => somme + flotte.nombreVehiculesActifs, 0)
  const maintenant = new Date()
  const debut = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate())
  const aujourdhui = alertes?.filter((alerte) => {
    const date = lireDateUtc(alerte.horodatageSortie)
    return date && date >= debut && date <= maintenant
  })
  const ouvertes = alertes?.filter((alerte) => !alerte.horodatageEntree)
  const recentes = [...(alertes ?? [])].sort((a, b) => Date.parse(b.horodatageSortie) - Date.parse(a.horodatageSortie)).slice(0, 3)

  return (
    <main className={styles.page}>
      <header className={styles.entete}>
        <div><p>Bonjour {utilisateur.prenom}</p><h1>Tableau de bord</h1></div>
        <div className={styles.creation}>
          {flottes.length < 2 ? (
            <Link to="/gestion/flottes/nouvelle" className={styles.primaire}>＋ Créer une flotte</Link>
          ) : <button className={styles.primaire} type="button" disabled>＋ Créer une flotte</button>}
          <small>2 flottes maximum par gestionnaire</small>
        </div>
      </header>
      {confirmation && <p role="status">{confirmation}</p>}
      <dl className={styles.compteursOfficiels}>
        <div><dt>Véhicules actifs</dt><dd>{actifs} <small>/ {total}</small></dd><p>Véhicules avec conducteur associé</p></div>
        <div><dt>Hors zone en ce moment</dt><dd className={styles.horsZone}>{ouvertes ? new Set(ouvertes.map((alerte) => alerte.vehiculeId)).size : '—'}</dd><p>Véhicules avec une alerte en cours</p></div>
        <div><dt>Alertes aujourd’hui</dt><dd>{aujourdhui?.length ?? '—'}</dd><p>Sorties de zone enregistrées</p></div>
        <div><dt>Conducteurs associés</dt><dd>{actifs}</dd><p>Seuls les véhicules avec conducteur sont simulés</p></div>
      </dl>

      <div className={styles.accueil}>
        <section>
          <h2>Mes flottes</h2>
          {!flottes.length && <EtatVide titre="Vous n’avez pas encore de flotte" />}
          <div className={styles.fiches}>
            {flottes.map((flotte) => {
              const carte = `/gestion/carte/${flotte.id}`
              const zone = `/gestion/flottes/${flotte.id}/modifier`
              const configuree = flotte.rayonMetres > 0 && flotte.centreLatitude != null && flotte.centreLongitude != null
              const dernierJour = alertes?.filter((a) => Number(a.flotteId) === flotte.id &&
                (lireDateUtc(a.horodatageSortie)?.getTime() ?? 0) >= maintenant.getTime() - 86400000).length
              return (
                <article className={styles.panneau} key={flotte.id}>
                  <div className={styles.titrePanneau}>
                    <h3>{flotte.nom}</h3>
                    <details className={styles.options}>
                      <summary aria-label={`Actions pour ${flotte.nom}`}>⋯</summary>
                      <Link to={zone}>Modifier</Link>
                      <button type="button" onClick={(event) => {
                        event.currentTarget.closest('details').open = false
                        setSuppression(flotte)
                      }}>Supprimer</button>
                    </details>
                  </div>
                  <p className={configuree ? styles.zoneDefinie : styles.horsZone}>
                    {configuree ? <><Icon nom="zone" taille={17} /> Zone · rayon {nombre.format(flotte.rayonMetres)} m</> : 'Aucune zone définie'}
                  </p>
                  <dl className={styles.statFlotte}>
                    <div><dt>Véhicules</dt><dd>{flotte.nombreVehicules}</dd></div>
                    <div><dt>Actifs</dt><dd>{flotte.nombreVehiculesActifs}</dd></div>
                    <div><dt>Alertes 24 h</dt><dd>{dernierJour ?? '—'}</dd></div>
                  </dl>
                  {!configuree && <p className={styles.avertissement}>Aucun contrôle de sortie n’est actif tant que la zone n’est pas tracée.</p>}
                  <div className={styles.actions}>
                    <Link className={styles.primaire} to={configuree ? carte : zone}>{configuree ? 'Ouvrir la carte' : 'Définir la zone'}</Link>
                    <Link className={styles.secondaire} to={configuree ? `/gestion/vehicules/${flotte.id}` : carte}>{configuree ? 'Véhicules' : 'Ouvrir la carte'}</Link>
                  </div>
                </article>
              )
            })}
          </div>
        </section>

        <section className={styles.panneau}>
          <div className={styles.titrePanneau}><h2>Dernières alertes</h2><Link to="/gestion/alertes">Voir le journal</Link></div>
          {erreurAlertes ? <ErreurBloc message={messageErreur(erreurAlertes)} onReessayer={rafraichirAlertes} /> :
            !alertes ? <Chargement texte="Chargement des alertes…" /> :
            !recentes.length ? <p>Aucune alerte enregistrée.</p> : (
              <ul className={styles.alertes}>
                {recentes.map((alerte) => {
                  const date = lireDateUtc(alerte.horodatageSortie)
                  const conducteur = [alerte.conducteurPrenom, alerte.conducteurNom].filter(Boolean).join(' ')
                  return (
                    <li key={alerte.id}>
                      <div className={styles.titrePanneau}>
                        <strong>{alerte.immatriculation ?? `Véhicule ${alerte.vehiculeId}`}</strong>
                        {date && <time dateTime={date.toISOString()}>{heure.format(date)}</time>}
                      </div>
                      <span>{conducteur && `${conducteur} · `}sortie de zone{!alerte.horodatageEntree && ' · en cours'}</span>
                    </li>
                  )
                })}
              </ul>
            )}
        </section>
      </div>
      {suppression && <SuppressionFlotteDialog flotte={suppression} onAnnuler={() => setSuppression(null)}
        onSupprimee={() => {
          setConfirmation(`La flotte « ${suppression.nom} » a été supprimée.`)
          setSuppression(null)
          rafraichirMenu()
        }} />}
    </main>
  )
}
