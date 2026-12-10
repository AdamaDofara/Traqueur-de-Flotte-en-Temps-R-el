import { useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router-dom'
import { lireDateUtc } from '../api/alertes.js'
import { messageErreur } from '../api/client.js'
import { Chargement, ErreurBloc, EtatVide } from '../components/ui/Etats.jsx'
import styles from './TableauDeBordGestionnaire.module.css'

const heure = new Intl.DateTimeFormat('fr-FR', { timeStyle: 'medium' })
const jour = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short' })
const taillePage = 8

export default function JournalAlertesGestionnaire() {
  const { flotteId = '' } = useParams()
  return <Journal key={flotteId} flotteInitiale={flotteId} />
}

function Journal({ flotteInitiale }) {
  const { liste, alertes, erreurAlertes, rafraichirMenu, rafraichirAlertes } = useOutletContext()
  const [flotte, choisirFlotte] = useState(flotteInitiale)
  const [vehicule, choisirVehicule] = useState('')
  const [du, setDu] = useState('')
  const [au, setAu] = useState('')
  const [page, setPage] = useState(1)

  const flottes = liste?.flottes ?? []
  const noms = new Map(flottes.map((f) => [String(f.id), f.nom]))
  const parFlotte = (alertes ?? []).filter((a) => !flotte || String(a.flotteId) === flotte)
  const vehicules = new Map(parFlotte.map((a) => [a.vehiculeId, a.immatriculation ?? `Véhicule ${a.vehiculeId}`]))
  const debut = du ? new Date(du + 'T00:00:00') : null
  const fin = au ? new Date(au + 'T00:00:00') : null
  if (fin) fin.setDate(fin.getDate() + 1)
  const lignes = parFlotte.filter((a) => {
    const sortie = lireDateUtc(a.horodatageSortie)
    return (!vehicule || String(a.vehiculeId) === vehicule) &&
      (!debut || (sortie && sortie >= debut)) && (!fin || (sortie && sortie < fin))
  }).sort((a, b) => lireDateUtc(b.horodatageSortie) - lireDateUtc(a.horodatageSortie))
  const pages = Math.max(1, Math.ceil(lignes.length / taillePage))
  const courante = Math.min(page, pages)
  const index = (courante - 1) * taillePage

  const changerFlotte = (valeur) => {
    choisirFlotte(valeur)
    choisirVehicule('')
    setPage(1)
  }

  return (
    <main className={styles.page}>
      <header className={styles.entete}>
        <div><p>{noms.get(flotte) ?? 'Toutes mes flottes'} · de la plus récente à la plus ancienne</p><h1>Journal des alertes</h1></div>
        {alertes && <p><strong>{lignes.length}</strong> {lignes.length === 1 ? 'alerte' : 'alertes'}</p>}
      </header>
      <div className={styles.filtresJournal}>
        <label>Flotte<select value={flotte} onChange={(e) => changerFlotte(e.target.value)}>
          <option value="">Toutes les flottes</option>
          {flottes.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
        </select></label>
        <label>Véhicule<select value={vehicule} onChange={(e) => { choisirVehicule(e.target.value); setPage(1) }}>
          <option value="">Tous les véhicules</option>
          {[...vehicules].map(([id, nom]) => <option key={id} value={id}>{nom}</option>)}
        </select></label>
        <label>Du<input type="date" value={du} onChange={(e) => { setDu(e.target.value); setPage(1) }} /></label>
        <label>Au<input type="date" value={au} min={du || undefined} onChange={(e) => { setAu(e.target.value); setPage(1) }} /></label>
        <button type="button" className={styles.secondaire} onClick={() => {
          changerFlotte(''); setDu(''); setAu('')
        }}>Réinitialiser</button>
      </div>
      {liste?.erreur ? <ErreurBloc message={messageErreur(liste.erreur)} onReessayer={rafraichirMenu} /> :
        erreurAlertes ? <ErreurBloc message={messageErreur(erreurAlertes)} onReessayer={rafraichirAlertes} /> :
        !alertes ? <Chargement texte="Chargement des alertes…" /> :
        !lignes.length ? <EtatVide titre="Aucune alerte pour cette sélection" /> : (
          <section className={styles.tableJournal}>
            <table aria-label="Alertes de zone">
              <thead><tr>
                <th scope="col">Sortie de zone</th><th scope="col">Retour en zone</th>
                <th scope="col">Véhicule</th><th scope="col">Conducteur</th>
                <th scope="col">Flotte</th><th scope="col">Position de sortie</th><th scope="col">Carte</th>
              </tr></thead>
              <tbody>
                {lignes.slice(index, index + taillePage).map((a) => {
                  const sortie = lireDateUtc(a.horodatageSortie)
                  const entree = lireDateUtc(a.horodatageEntree)
                  const minutes = sortie && entree ? Math.max(0, Math.round((entree - sortie) / 60000)) : null
                  const point = Number.isFinite(a.latitudeSortie) && Number.isFinite(a.longitudeSortie)
                  return (
                    <tr key={a.id} className={!entree ? styles.alerteOuverte : undefined}>
                      <td>{sortie ? <><time dateTime={sortie.toISOString()}>{heure.format(sortie)}</time><small>{jour.format(sortie)}</small></> : '—'}</td>
                      <td>{entree ? `${heure.format(entree)}${minutes == null ? '' : ` · ${minutes} min`}` : <span className={styles.pastilleOuverte}>En cours</span>}</td>
                      <td><code>{vehicules.get(a.vehiculeId)}</code></td>
                      <td>{[a.conducteurPrenom, a.conducteurNom].filter(Boolean).join(' ') || '—'}</td>
                      <td>{noms.get(String(a.flotteId)) ?? a.flotteNom ?? '—'}</td>
                      <td>{point ? <code>{a.latitudeSortie.toFixed(4)}, {a.longitudeSortie.toFixed(4)}</code> : '—'}</td>
                      <td>{point && <Link to={`/gestion/carte/${a.flotteId}?alerte=${a.id}`}>Voir sur la carte</Link>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <div className={styles.paginationOfficielle}>
              <span>{index + 1} – {Math.min(index + taillePage, lignes.length)} sur {lignes.length}</span>
              <div className={styles.actions}>
                <button className={styles.secondaire} type="button" disabled={courante === 1} onClick={() => setPage(courante - 1)}>Précédent</button>
                <button className={styles.secondaire} type="button" disabled={courante === pages} onClick={() => setPage(courante + 1)}>Suivant</button>
              </div>
            </div>
          </section>
        )}
    </main>
  )
}
