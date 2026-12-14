import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getToutesAlertes, lireDateUtc } from '../api/alertes.js'
import { messageErreur } from '../api/client.js'
import { getFlotte, getFlottes, getPositionsFlotte } from '../api/flottes.js'
import { changerEtatCompte, getUtilisateurs } from '../api/users.js'
import { useAuth } from '../auth/useAuth.js'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import FleetMap from '../components/FleetMap.jsx'
import { Chargement, ErreurBloc, EtatVide } from '../components/ui/Etats.jsx'
import PastilleTempsReel from '../conducteur/PastilleTempsReel.jsx'
import { useFleetSocket } from '../realtime/useFleetSocket.js'
import { estHorsZone } from '../utils/geo.js'
import styles from './AdminPages.module.css'

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
const dateTexte = (valeur) => { const date = lireDateUtc(valeur); return date ? dateFormat.format(date) : '—' }
const nom = (prenom, nomFamille) => [prenom, nomFamille].filter(Boolean).join(' ') || '—'
const zoneFlotte = (flotte) => flotte.centreLatitude != null && flotte.centreLongitude != null && flotte.rayonMetres > 0
  ? { latitude: flotte.centreLatitude, longitude: flotte.centreLongitude, rayonMetres: flotte.rayonMetres } : null

function useChargement(charger, dependances = []) {
  const [revision, setRevision] = useState(0)
  const [resultat, setResultat] = useState(null)
  useEffect(() => {
    let actif = true
    Promise.resolve().then(charger).then(
      (donnees) => { if (actif) setResultat({ revision, donnees }) },
      (erreur) => { if (actif) setResultat({ revision, erreur }) },
    )
    return () => { actif = false }
  // Les dépendances correspondent aux paramètres de la requête.
  }, [revision, ...dependances]) // eslint-disable-line react-hooks/exhaustive-deps
  return { resultat: resultat?.revision === revision ? resultat : null, reessayer: () => setRevision((valeur) => valeur + 1) }
}

function Contenu({ resultat, reessayer, children }) {
  if (!resultat) return <Chargement />
  if (resultat.erreur) return <ErreurBloc message={messageErreur(resultat.erreur)} onReessayer={reessayer} />
  return children(resultat.donnees)
}

function Entete({ titre, sousTitre, children }) {
  return <header className={styles.entete}><div><p>{sousTitre}</p><h1>{titre}</h1></div>{children}</header>
}

function Compteurs({ items }) {
  return <dl className={styles.compteurs}>{items.map(([titre, valeur]) => <div key={titre}><dt>{titre}</dt><dd>{valeur}</dd></div>)}</dl>
}

export function SupervisionAdmin() {
  const { resultat, reessayer } = useChargement(() => Promise.all([getFlottes(), getToutesAlertes(), getUtilisateurs()]))
  return <main className={styles.page}><Entete titre="Supervision" sousTitre="Vue d’ensemble" />
    <Contenu resultat={resultat} reessayer={reessayer}>{([flottes, alertes, utilisateurs]) => {
      const ouvertes = alertes.filter((alerte) => !alerte.horodatageEntree)
      return <><Compteurs items={[
        ['Flottes', flottes.length], ['Gestionnaires', utilisateurs.filter((user) => user.role === 'GESTIONNAIRE').length],
        ['Véhicules actifs', flottes.reduce((total, flotte) => total + (flotte.nombreVehiculesActifs ?? 0), 0)], ['Alertes en cours', ouvertes.length],
      ]} />
        <div className={styles.titreSection}><h2>Toutes les flottes</h2><span>{flottes.length} flottes</span></div>
        {!flottes.length ? <EtatVide titre="Aucune flotte" /> : <div className={styles.table}><table><thead><tr><th>Flotte</th><th>Gestionnaire</th><th>Actifs / total</th><th>Zone</th><th>Alertes en cours</th><th /></tr></thead><tbody>
          {flottes.map((flotte) => <tr key={flotte.id}><td><strong>{flotte.nom}</strong></td><td>{nom(flotte.gestionnairePrenom, flotte.gestionnaireNom)}</td><td>{flotte.nombreVehiculesActifs} / {flotte.nombreVehicules}</td><td>{zoneFlotte(flotte) ? `${new Intl.NumberFormat('fr-FR').format(flotte.rayonMetres)} m` : 'Non définie'}</td><td>{ouvertes.filter((alerte) => alerte.flotteId === flotte.id).length}</td><td><Link to={`/admin/carte?flotte=${flotte.id}`}>Voir en direct</Link></td></tr>)}
        </tbody></table></div>}
      </>
    }}</Contenu></main>
}

export function CarteAdmin() {
  const [params, setParams] = useSearchParams()
  const { resultat, reessayer } = useChargement(getFlottes)
  return <main className={styles.page}><Entete titre="Carte en direct" sousTitre="Supervision des flottes" />
    <div className={styles.lecture}>Lecture seule</div>
    <Contenu resultat={resultat} reessayer={reessayer}>{(flottes) => {
      if (!flottes.length) return <EtatVide titre="Aucune flotte à afficher" />
      const id = flottes.some((flotte) => String(flotte.id) === params.get('flotte')) ? params.get('flotte') : String(flottes[0].id)
      return <><label className={styles.selecteur}>Flotte<select value={id} onChange={(event) => setParams({ flotte: event.target.value })}>{flottes.map((flotte) => <option key={flotte.id} value={flotte.id}>{flotte.nom}</option>)}</select></label><ChargementCarte key={id} id={Number(id)} /></>
    }}</Contenu></main>
}

function ChargementCarte({ id }) {
  const { resultat, reessayer } = useChargement(() => Promise.all([getFlotte(id), getPositionsFlotte(id), getToutesAlertes()]), [id])
  return <Contenu resultat={resultat} reessayer={reessayer}>{([flotte, positions, alertes]) => <SuiviAdmin flotte={flotte} initiales={positions} alertesInitiales={alertes} />}</Contenu>
}

function SuiviAdmin({ flotte, initiales, alertesInitiales }) {
  const zone = zoneFlotte(flotte)
  const vehicules = flotte.vehicules ?? []
  const { positions, trajets, alerts, status } = useFleetSocket(flotte.id, { positionsInitiales: initiales, zone, vehicules: vehicules.map((vehicule) => ({ ...vehicule, position: initiales.find((point) => point.vehiculeId === vehicule.id) })) })
  const ouvertes = new Map(alertesInitiales.filter((alerte) => alerte.flotteId === flotte.id && !alerte.horodatageEntree).map((alerte) => [alerte.vehiculeId, true]))
  ;[...alerts].reverse().forEach((alerte) => { if (alerte.type === 'OUVERTE') ouvertes.set(alerte.vehiculeId, true); if (alerte.type === 'CLOTUREE') ouvertes.delete(alerte.vehiculeId) })
  const marqueurs = vehicules.flatMap((vehicule) => {
    const point = positions.get(vehicule.id)
    return point ? [{ id: vehicule.id, latitude: point.latitude, longitude: point.longitude, libelle: vehicule.immatriculation, horsZone: estHorsZone(point, zone) }] : []
  })
  return <><div className={styles.carteEntete}><div><h2>{flotte.nom}</h2><span>{flotte.nombreVehiculesActifs} actifs sur {vehicules.length} · {ouvertes.size} alertes en cours</span></div><PastilleTempsReel status={status} /></div>
    {status === 'reconnexion' && <p className={styles.avertissement} role="status">Connexion temps réel perdue. Reconnexion en cours.</p>}
    {!zone && <p className={styles.avertissement}>Aucune zone définie pour cette flotte.</p>}
    <FleetMap key={flotte.id} zone={zone} vehicules={marqueurs} trajets={trajets} hauteur={560} legende readOnly />
    {!marqueurs.length && <p>Aucune position connue pour cette flotte.</p>}
  </>
}

export function AlertesAdmin() {
  const { resultat, reessayer } = useChargement(getToutesAlertes)
  const [gestionnaire, setGestionnaire] = useState('')
  const [flotte, setFlotte] = useState('')
  const [vehicule, setVehicule] = useState('')
  const [debut, setDebut] = useState('')
  const [fin, setFin] = useState('')
  const [page, setPage] = useState(1)
  return <main className={styles.page}><Entete titre="Toutes les alertes" sousTitre="Journal des sorties de zone" />
    <Contenu resultat={resultat} reessayer={reessayer}>{(alertes) => {
      const gestionnaires = new Map(alertes.filter((alerte) => alerte.gestionnaireId != null).map((alerte) => [String(alerte.gestionnaireId), nom(alerte.gestionnairePrenom, alerte.gestionnaireNom)]))
      const flottes = new Map(alertes.filter((alerte) => alerte.flotteId != null).map((alerte) => [String(alerte.flotteId), alerte.flotteNom]))
      const vehicules = new Map(alertes.filter((alerte) => alerte.vehiculeId != null).map((alerte) => [String(alerte.vehiculeId), alerte.immatriculation ?? `Véhicule ${alerte.vehiculeId}`]))
      const dateDebut = debut ? new Date(`${debut}T00:00:00`) : null
      const dateFin = fin ? new Date(`${fin}T00:00:00`) : null
      if (dateFin) dateFin.setDate(dateFin.getDate() + 1)
      const lignes = alertes.filter((alerte) => {
        const sortie = lireDateUtc(alerte.horodatageSortie)
        return (!gestionnaire || String(alerte.gestionnaireId) === gestionnaire) && (!flotte || String(alerte.flotteId) === flotte) && (!vehicule || String(alerte.vehiculeId) === vehicule) && (!dateDebut || (sortie && sortie >= dateDebut)) && (!dateFin || (sortie && sortie < dateFin))
      }).sort((a, b) => (lireDateUtc(b.horodatageSortie)?.getTime() ?? 0) - (lireDateUtc(a.horodatageSortie)?.getTime() ?? 0))
      const pages = Math.max(1, Math.ceil(lignes.length / 10)); const courante = Math.min(page, pages)
      return <><div className={styles.filtres}><label>Gestionnaire<select value={gestionnaire} onChange={(event) => { setGestionnaire(event.target.value); setPage(1) }}><option value="">Tous les gestionnaires</option>{[...gestionnaires].map(([id, libelle]) => <option key={id} value={id}>{libelle}</option>)}</select></label><label>Flotte<select value={flotte} onChange={(event) => { setFlotte(event.target.value); setPage(1) }}><option value="">Toutes les flottes</option>{[...flottes].map(([id, libelle]) => <option key={id} value={id}>{libelle}</option>)}</select></label><label>Véhicule<select value={vehicule} onChange={(event) => { setVehicule(event.target.value); setPage(1) }}><option value="">Tous les véhicules</option>{[...vehicules].map(([id, libelle]) => <option key={id} value={id}>{libelle}</option>)}</select></label><label>Du<input type="date" value={debut} onChange={(event) => { setDebut(event.target.value); setPage(1) }} /></label><label>Au<input type="date" min={debut || undefined} value={fin} onChange={(event) => { setFin(event.target.value); setPage(1) }} /></label></div>
        {!lignes.length ? <EtatVide titre="Aucune alerte pour cette sélection" /> : <><div className={styles.table}><table><thead><tr><th>Sortie</th><th>Retour</th><th>Véhicule</th><th>Conducteur</th><th>Flotte · gestionnaire</th><th>Position de sortie</th></tr></thead><tbody>{lignes.slice((courante - 1) * 10, courante * 10).map((alerte) => <tr key={alerte.id}><td>{dateTexte(alerte.horodatageSortie)}</td><td>{alerte.horodatageEntree ? dateTexte(alerte.horodatageEntree) : <span className={styles.alerte}>En cours</span>}</td><td><code>{alerte.immatriculation ?? '—'}</code></td><td>{nom(alerte.conducteurPrenom, alerte.conducteurNom)}</td><td>{alerte.flotteNom ?? '—'}<small>{nom(alerte.gestionnairePrenom, alerte.gestionnaireNom)}</small></td><td><code>{Number.isFinite(alerte.latitudeSortie) && Number.isFinite(alerte.longitudeSortie) ? `${alerte.latitudeSortie.toFixed(4)}, ${alerte.longitudeSortie.toFixed(4)}` : '—'}</code></td></tr>)}</tbody></table></div><Pagination page={courante} pages={pages} setPage={setPage} total={lignes.length} /></>}
      </>
    }}</Contenu></main>
}

function Pagination({ page, pages, setPage, total }) {
  return <div className={styles.pagination}><span>{total} résultats · page {page} / {pages}</span><div><button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>Précédent</button><button type="button" disabled={page === pages} onClick={() => setPage(page + 1)}>Suivant</button></div></div>
}

export function UtilisateursAdmin() {
  const { utilisateur } = useAuth()
  const { resultat, reessayer } = useChargement(getUtilisateurs)
  const [recherche, setRecherche] = useState('')
  const [role, setRole] = useState('')
  const [cible, setCible] = useState(null)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [page, setPage] = useState(1)
  async function confirmer() {
    setEnCours(true); setErreur('')
    try { await changerEtatCompte(cible.id, !cible.actif); setConfirmation(`Compte de ${nom(cible.prenom, cible.nom)} ${cible.actif ? 'désactivé' : 'activé'}.`); setCible(null); reessayer() }
    catch (exception) { setErreur(messageErreur(exception)) }
    finally { setEnCours(false) }
  }
  return <main className={styles.page}><Entete titre="Utilisateurs" sousTitre="Administration des comptes" />
    {confirmation && <p role="status">{confirmation}</p>}
    <Contenu resultat={resultat} reessayer={reessayer}>{(utilisateurs) => {
      const filtre = recherche.trim().toLocaleLowerCase('fr')
      const lignes = utilisateurs.filter((user) => (!role || user.role === role) && `${user.prenom} ${user.nom} ${user.email}`.toLocaleLowerCase('fr').includes(filtre))
      const pages = Math.max(1, Math.ceil(lignes.length / 10)); const courante = Math.min(page, pages)
      return <><Compteurs items={[["Comptes", utilisateurs.length], ['Gestionnaires', utilisateurs.filter((user) => user.role === 'GESTIONNAIRE').length], ['Conducteurs', utilisateurs.filter((user) => user.role === 'CONDUCTEUR').length], ['Comptes inactifs', utilisateurs.filter((user) => !user.actif).length]]} />
        <div className={styles.filtres}><label>Rechercher<input type="search" value={recherche} placeholder="Nom ou e-mail" onChange={(event) => { setRecherche(event.target.value); setPage(1) }} /></label><label>Rôle<select value={role} onChange={(event) => { setRole(event.target.value); setPage(1) }}><option value="">Tous les rôles</option><option value="ADMINISTRATEUR">Administrateur</option><option value="GESTIONNAIRE">Gestionnaire</option><option value="CONDUCTEUR">Conducteur</option></select></label></div>
        {!lignes.length ? <EtatVide titre="Aucun utilisateur pour cette sélection" /> : <><div className={styles.table}><table><thead><tr><th>Nom</th><th>E-mail</th><th>Rôle</th><th>Statut</th><th>Action</th></tr></thead><tbody>{lignes.slice((courante - 1) * 10, courante * 10).map((user) => <tr key={user.id}><td><strong>{nom(user.prenom, user.nom)}</strong></td><td>{user.email}</td><td><span className={styles.role}>{user.role === 'ADMINISTRATEUR' ? 'Administrateur' : user.role === 'GESTIONNAIRE' ? 'Gestionnaire' : 'Conducteur'}</span></td><td><span className={user.actif ? styles.actif : styles.inactif}>{user.actif ? 'Actif' : 'Inactif'}</span></td><td><button type="button" disabled={user.id === utilisateur.id} title={user.id === utilisateur.id ? 'Votre propre compte ne peut pas être modifié ici' : undefined} onClick={() => { setErreur(''); setCible(user) }}>{user.actif ? 'Désactiver' : 'Activer'}</button></td></tr>)}</tbody></table></div><Pagination page={courante} pages={pages} setPage={setPage} total={lignes.length} /></>}
      </>
    }}</Contenu>
    {cible && <ConfirmDialog titre={`${cible.actif ? 'Désactiver' : 'Activer'} ce compte ?`} libelleConfirmer={cible.actif ? 'Désactiver' : 'Activer'} chargement={enCours} erreur={erreur} onAnnuler={() => setCible(null)} onConfirmer={confirmer}><p>{nom(cible.prenom, cible.nom)} · {cible.email}</p>{cible.actif && <p>Cette personne ne pourra plus se connecter. Si elle est conductrice, son véhicule ne sera plus suivi.</p>}</ConfirmDialog>}
  </main>
}