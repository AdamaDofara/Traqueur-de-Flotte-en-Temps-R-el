import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { getAlertesFlotte, lireDateUtc } from '../api/alertes.js'
import { messageErreur } from '../api/client.js'
import { getFlotte } from '../api/flottes.js'
import { Chargement, ErreurBloc, EtatVide } from '../components/ui/Etats.jsx'
import { MODE_SIMULE } from '../realtime/mode.js'
import { connecterStomp } from '../realtime/stompClient.js'
import styles from './JournalAlertesGestionnaire.module.css'

const formatDate = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

const formatCoordonnee = new Intl.NumberFormat('fr-FR', {
  maximumFractionDigits: 5,
})

const PAR_PAGE = 10

function dateLisible(valeur) {
  const date = lireDateUtc(valeur)
  return date ? formatDate.format(date) : '—'
}

function coordonnees(alerte) {
  if (alerte.latitudeSortie == null || alerte.longitudeSortie == null) return '—'
  return [alerte.latitudeSortie, alerte.longitudeSortie]
    .map((valeur) => formatCoordonnee.format(valeur))
    .join(' / ')
}

export default function JournalAlertesGestionnaire() {
  const id = Number(useParams().flotteId)

  if (!Number.isSafeInteger(id) || id <= 0) {
    return (
      <main className={styles.page}>
        <ErreurBloc titre="Identifiant de flotte invalide" />
      </main>
    )
  }

  return <JournalFlotte key={id} id={id} />
}

function JournalFlotte({ id }) {
  const [tentative, setTentative] = useState(0)
  const [resultat, setResultat] = useState(null)
  const [erreurChargement, setErreurChargement] = useState('')
  const [statut, setStatut] = useState('connexion')

  useEffect(() => {
    if (MODE_SIMULE) return undefined

    let actif = true
    const fermer = connecterStomp({
      abonnements: [{
        destination: `/topic/flottes/${id}/alertes`,
        surMessage: (alerte) => {
          if (actif && (alerte?.type === 'OUVERTE' || alerte?.type === 'CLOTUREE')) {
            setTentative((valeur) => valeur + 1)
          }
        },
      }],
      surStatut: (nouveauStatut) => {
        if (!actif) return
        setStatut(nouveauStatut)
        // Recharge aussi après une reconnexion pour retrouver les événements manqués.
        if (nouveauStatut === 'connecte') setTentative((valeur) => valeur + 1)
      },
    })

    return () => {
      actif = false
      fermer()
    }
  }, [id])

  useEffect(() => {
    let actif = true
    Promise.all([getFlotte(id), getAlertesFlotte(id)]).then(
      ([flotte, alertes]) => {
        if (!actif) return
        setResultat({ flotte, alertes })
        setErreurChargement('')
      },
      (erreur) => {
        if (actif) setErreurChargement(messageErreur(erreur, "Impossible de charger les alertes."))
      },
    )
    return () => { actif = false }
  }, [id, tentative])

  return (
    <main className={styles.page}>

      <header className={styles.entete}>
        <div>
          <h1>Journal des alertes</h1>
          {resultat?.flotte && <p>{resultat.flotte.nom}</p>}
        </div>
        <button type="button" onClick={() => setTentative((valeur) => valeur + 1)}>
          Actualiser
        </button>
      </header>

      <p role="status">
        {MODE_SIMULE ? 'Historique enregistré · mode simulé' :
          statut === 'connecte' ? 'Mises à jour en direct' :
          statut === 'reconnexion' ? 'Reconnexion au temps réel…' :
          'Connexion au temps réel…'}
      </p>

      {erreurChargement && (
        <ErreurBloc
          message={erreurChargement}
          onReessayer={() => setTentative((valeur) => valeur + 1)}
        />
      )}
      {!resultat && !erreurChargement && (
        <Chargement texte="Chargement des alertes…" />
      )}
      {resultat && <ListeAlertes flotteId={id} alertes={resultat.alertes} />}
    </main>
  )
}

function nomConducteur(alerte) {
  return [alerte.conducteurPrenom, alerte.conducteurNom].filter(Boolean).join(' ')
}

function celluleCsv(valeur) {
  const texte = String(valeur ?? '')
  // Évite qu’Excel interprète un texte saisi comme une formule.
  const protege = typeof valeur === 'string' && /^\s*[=+@-]|^[\t\r\n]/u.test(texte)
    ? "'" + texte
    : texte
  return '"' + protege.replaceAll('"', '""') + '"'
}

function construireCsv(alertes, vehicules) {
  const enTetes = [
    'ID alerte', 'Véhicule', 'Conducteur à la sortie', 'État', 'Sortie (UTC)',
    'Retour (UTC)', 'Latitude de sortie', 'Longitude de sortie',
    'Latitude de retour', 'Longitude de retour',
  ]
  const dateUtc = (valeur) => lireDateUtc(valeur)?.toISOString() ?? ''
  const lignes = alertes.map((alerte) => [
    alerte.id,
    vehicules.get(alerte.vehiculeId),
    nomConducteur(alerte),
    alerte.horodatageEntree ? 'Clôturée' : 'En cours',
    dateUtc(alerte.horodatageSortie),
    dateUtc(alerte.horodatageEntree),
    alerte.latitudeSortie,
    alerte.longitudeSortie,
    alerte.latitudeEntree,
    alerte.longitudeEntree,
  ])
  return '\uFEFF' + [enTetes, ...lignes]
    .map((ligne) => ligne.map(celluleCsv).join(';'))
    .join('\r\n') + '\r\n'
}

function exporterAlertes(flotteId, alertes, vehicules) {
  const fichier = new Blob([construireCsv(alertes, vehicules)], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(fichier)
  const lien = document.createElement('a')
  lien.href = url
  lien.download = `alertes-flotte-${flotteId}.csv`
  document.body.append(lien)
  lien.click()
  lien.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function ListeAlertes({ flotteId, alertes }) {
  const [etat, setEtat] = useState('toutes')
  const [vehiculeId, setVehiculeId] = useState('')
  const [page, setPage] = useState(1)

  if (alertes.length === 0) {
    return <EtatVide titre="Aucune alerte enregistrée pour cette flotte" />
  }

  const vehicules = new Map(
    alertes.map((alerte) => [
      alerte.vehiculeId, alerte.immatriculation ?? `Véhicule ${alerte.vehiculeId}`,
    ]),
  )
  const filtrees = alertes.filter((alerte) => {
    const correspondAuVehicule = !vehiculeId || String(alerte.vehiculeId) === vehiculeId
    const correspondAEtat = etat === 'toutes'
      || (etat === 'ouvertes' && !alerte.horodatageEntree)
      || (etat === 'cloturees' && Boolean(alerte.horodatageEntree))
    return correspondAuVehicule && correspondAEtat
  })
  const totalPages = Math.max(1, Math.ceil(filtrees.length / PAR_PAGE))
  const pageVisible = Math.min(page, totalPages)
  const debut = (pageVisible - 1) * PAR_PAGE
  const visibles = filtrees.slice(debut, debut + PAR_PAGE)

  return (
    <>
      <div className={styles.filtres}>
        <label>
          Véhicule
          <select value={vehiculeId} onChange={(event) => {
            setVehiculeId(event.target.value)
            setPage(1)
          }}>
            <option value="">Tous les véhicules</option>
            {[...vehicules].map(([id, libelle]) => <option key={id} value={id}>{libelle}</option>)}
          </select>
        </label>
        <label>
          État
          <select value={etat} onChange={(event) => {
            setEtat(event.target.value)
            setPage(1)
          }}>
            <option value="toutes">Toutes les alertes</option>
            <option value="ouvertes">En cours</option>
            <option value="cloturees">Clôturées</option>
          </select>
        </label>
        <button type="button" disabled={!vehiculeId && etat === 'toutes'} onClick={() => {
          setVehiculeId('')
          setEtat('toutes')
          setPage(1)
        }}>
          Réinitialiser les filtres
        </button>
        <button type="button" disabled={filtrees.length === 0}
          onClick={() => exporterAlertes(flotteId, filtrees, vehicules)}>
          Exporter en CSV
        </button>
      </div>

      <p role="status">{filtrees.length} sur {alertes.length} alertes</p>

      {visibles.length === 0 ? (
        <EtatVide titre="Aucune alerte ne correspond aux filtres" />
      ) : (
        <div className={styles.tableau}>
          <table>
            <caption>Alertes de la plus récente à la plus ancienne</caption>
            <thead>
              <tr>
                <th scope="col">Véhicule</th>
                <th scope="col">Conducteur à la sortie</th>
                <th scope="col">Sortie</th>
                <th scope="col">Retour</th>
                <th scope="col">Coordonnées de sortie</th>
                <th scope="col">État</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((alerte) => (
                <tr key={alerte.id}>
                  <th scope="row">{vehicules.get(alerte.vehiculeId)}</th>
                  <td>{nomConducteur(alerte) || '—'}</td>
                  <td>{dateLisible(alerte.horodatageSortie)}</td>
                  <td>{alerte.horodatageEntree ? dateLisible(alerte.horodatageEntree) : '—'}</td>
                  <td>{coordonnees(alerte)}</td>
                  <td>
                    <span className={alerte.horodatageEntree ? styles.cloturee : styles.ouverte}>
                      {alerte.horodatageEntree ? 'Clôturée' : 'En cours'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <nav className={styles.pagination} aria-label="Pages du journal">
          <button type="button" disabled={pageVisible === 1} onClick={() => setPage(pageVisible - 1)}>
            Précédente
          </button>
          <span>Page {pageVisible} sur {totalPages}</span>
          <button type="button" disabled={pageVisible === totalPages} onClick={() => setPage(pageVisible + 1)}>
            Suivante
          </button>
        </nav>
      )}
    </>
  )
}


