import { useEffect, useId, useRef, useState } from 'react'
import { useParams, useSearchParams, useOutletContext } from 'react-router-dom'
import { messageErreur } from '../api/client.js'
import { estHorsZone, zoneDepuis } from '../utils/geo.js'
import { useFleetSocket } from '../realtime/useFleetSocket.js'
import { lireDateUtc } from '../api/alertes.js'
import { getFlotte, getPositionsFlotte } from '../api/flottes.js'
import { rechercherConducteur } from '../api/users.js'
import {
  associerConducteur, creerVehicule, dissocierConducteur, getVehiculesFlotte,
  LIBELLES_TYPE, modifierVehicule,
} from '../api/vehicules.js'
import Icon from '../components/Icon.jsx'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import SuppressionVehiculeDialog from '../components/SuppressionVehiculeDialog.jsx'
import { Chargement, ErreurBloc, EtatVide } from '../components/ui/Etats.jsx'
import styles from './VehiculesGestionnaire.module.css'

export default function VehiculesGestionnaire() {
  const { flotteId } = useParams()
  const id = Number(flotteId)

  if (!Number.isSafeInteger(id) || id <= 0) {
    return (
      <main className={styles.page}>
        <ErreurBloc titre="Identifiant de flotte invalide" />
      </main>
    )
  }
  return <VehiculesFlotte key={id} id={id} />
}

function VehiculesFlotte({ id }) {
  const [tentative, setTentative] = useState(0)
  const [resultat, setResultat] = useState(null)
  const [action, setAction] = useState(null)
  const [confirmation, setConfirmation] = useState('')
  const [recherche, setRecherche] = useState('')
  const [etat, setEtat] = useState('')
  const [type, setType] = useState('')

  const actualiser = () => setTentative((valeur) => valeur + 1)

  useEffect(() => {
    let pageOuverte = true

    // Le client API ajoute le JWT. Spring vérifie les droits sur la flotte.
    Promise.all([getFlotte(id), getVehiculesFlotte(id), getPositionsFlotte(id)]).then(
      ([flotte, vehicules, positions]) => {
        if (pageOuverte) setResultat({ tentative, flotte, vehicules, positions })
      },
      (erreur) => {
        if (pageOuverte) setResultat({ tentative, erreur: messageErreur(erreur) })
      },
    )

    return () => { pageOuverte = false }
  }, [id, tentative])

  const chargement = resultat?.tentative !== tentative
  const fermer = () => setAction(null)

  function ouvrir(type, vehicule = null) {
    setConfirmation('')
    setAction({ type, vehicule })
  }

  function terminer(message) {
    fermer()
    setConfirmation(message)
    // Recharge les vraies valeurs calculées par Spring, notamment actif.
    actualiser()
  }

  return (
    <main className={styles.page}>

      <header className={styles.entete}>
        <div>
          {resultat?.flotte && <p>{resultat.flotte.nom}</p>}
          <h1>Véhicules</h1>
        </div>
        <div className={styles.actions}>
          <button type="button" onClick={actualiser} disabled={chargement || !!action}>
            Actualiser
          </button>
          <button type="button" className={styles.primaire}
            disabled={chargement || !!resultat?.erreur || !!action}
            onClick={() => ouvrir('creer')}>
            Ajouter un véhicule
          </button>
        </div>
      </header>

      {confirmation && <p className={styles.succes} role="status">{confirmation}</p>}

      {(action?.type === 'creer' || action?.type === 'modifier') && (
        <FormulaireVehicule vehicule={action.vehicule} flotteId={id}
          onAnnuler={fermer} onEnregistre={terminer} />
      )}
      {action?.type === 'associer' && (
        <FormulaireConducteur vehicule={action.vehicule}
          onAnnuler={fermer} onAssocie={terminer} />
      )}
      {action?.type === 'dissocier' && (
        <DissocierConducteur vehicule={action.vehicule}
          onAnnuler={fermer} onDissocie={terminer} />
      )}
      {action?.type === 'supprimer' && (
        <SuppressionVehiculeDialog vehicule={action.vehicule} onAnnuler={fermer}
          onSupprime={() => terminer('Le véhicule a été supprimé.')} />
      )}

      {chargement ? (
        <Chargement texte="Chargement des véhicules…" />
      ) : resultat.erreur ? (
        <ErreurBloc message={resultat.erreur} onReessayer={actualiser} />
      ) : resultat.vehicules.length === 0 ? (
        <EtatVide titre="Aucun véhicule dans cette flotte" />
      ) : (
        <ListeVehicules flotte={resultat.flotte} positionsInitiales={resultat.positions} vehicules={resultat.vehicules} bloque={!!action} onAction={ouvrir}
          recherche={recherche} setRecherche={setRecherche} etat={etat} setEtat={setEtat}
          type={type} setType={setType} />
      )}
    </main>
  )
}

function normaliser(texte) {
  return texte.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('fr')
}

function ListeVehicules({ flotte, positionsInitiales, vehicules, bloque, onAction, recherche, setRecherche, etat, setEtat, type, setType }) {
  const terme = normaliser(recherche.trim())
  const visibles = vehicules.filter((vehicule) => {
    const texte = [vehicule.immatriculation, vehicule.conducteurPrenom, vehicule.conducteurNom]
      .filter(Boolean).join(' ')
    const correspondEtat = !etat || Boolean(vehicule.actif) === (etat === 'actif')
    return normaliser(texte).includes(terme) && correspondEtat && (!type || type === vehicule.type)
  })

  return (
    <>
      <fieldset className={styles.filtres} disabled={bloque}>
        <legend>Filtrer les véhicules</legend>
        <label>
          Recherche
          <input type="search" value={recherche}
            onChange={(event) => setRecherche(event.target.value)} />
        </label>
        <label>
          Type
          <select value={type} onChange={(event) => setType(event.target.value)}>
            <option value="">Tous les types</option>
            {Object.entries(LIBELLES_TYPE).map(([valeur, libelle]) =>
              <option key={valeur} value={valeur}>{libelle}</option>
            )}
          </select>
        </label>
        <label>
          État
          <select value={etat} onChange={(event) => setEtat(event.target.value)}>
            <option value="">Tous les états</option>
            <option value="actif">Actifs</option>
            <option value="inactif">Inactifs</option>
          </select>
        </label>
        <button type="button" disabled={!recherche && !type && !etat} onClick={() => {
          setRecherche('')
          setType('')
          setEtat('')
        }}>
          Réinitialiser les filtres
        </button>
      </fieldset>
      <p role="status">{visibles.length} sur {vehicules.length} véhicules</p>
      {visibles.length === 0 ? (
        <EtatVide titre="Aucun véhicule ne correspond aux filtres" />
      ) : (
        <TableauVehicules flotte={flotte} positionsInitiales={positionsInitiales} vehicules={visibles} bloque={bloque} onAction={onAction} />
      )}
    </>
  )
}

function TableauVehicules({ flotte, positionsInitiales, vehicules, bloque, onAction }) {
  const [params, setParams] = useSearchParams()
  const { alertes } = useOutletContext()
  const zone = zoneDepuis(flotte)
  const { positions } = useFleetSocket(flotte.id, { positionsInitiales, zone, vehicules: flotte.vehicules })
  const choisi = vehicules.find((v) => String(v.id) === params.get('vehicule')) ?? vehicules[0]

  function selectionner(v) {
    if (bloque || String(v.id) === params.get('vehicule')) return
    setParams((actuels) => {
      const suivants = new URLSearchParams(actuels)
      suivants.set('vehicule', String(v.id))
      return suivants
    })
  }
  const alertesLiees = (alertes ?? []).filter((a) => Number(a.flotteId) === flotte.id && a.vehiculeId === choisi?.id)
    .sort((a, b) => lireDateUtc(b.horodatageSortie) - lireDateUtc(a.horodatageSortie)).slice(0, 3)
  const conducteur = (v) => [v.conducteurPrenom, v.conducteurNom].filter(Boolean).join(' ')
  const date = (valeur) => lireDateUtc(valeur)?.toLocaleString('fr-FR') ?? '—'

  return (
    <div className={styles.detailGrille}>
      <div className={styles.tableau}>
        <table aria-label="Véhicules de la flotte">
          <thead><tr>
            <th scope="col">Immatriculation</th><th scope="col">Type</th><th scope="col">Conducteur</th>
            <th scope="col">État</th><th scope="col">Zone</th><th scope="col">Dernière position</th>
          </tr></thead>
          <tbody>
            {vehicules.map((v) => {
              const point = positions.get(v.id)
              const horsZone = estHorsZone(point, zone)
              return (
                <tr key={v.id}
                  className={`${styles.ligneVehicule} ${choisi?.id === v.id ? styles.ligneChoisie : ''}`}
                  onClick={() => selectionner(v)}>
                  <th scope="row">
                    <button className={styles.lienTexte} type="button" disabled={bloque}
                      aria-pressed={choisi?.id === v.id}
                      onClick={(event) => {
                        event.stopPropagation()
                        selectionner(v)
                      }}>
                      {v.immatriculation}
                    </button>
                  </th>
                  <td>{LIBELLES_TYPE[v.type] ?? v.type}</td>
                  <td>{conducteur(v) || 'Aucun conducteur'}</td>
                  <td><span className={v.actif ? styles.actif : styles.inactif}>{v.actif ? 'Actif' : 'Inactif'}</span></td>
                  <td>{horsZone == null ? '—' : horsZone ? 'Hors zone' : 'Dans la zone'}</td>
                  <td>{point ? date(point.recueA) : v.actif ? 'Aucune position' : 'Non simulé'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {choisi && (
        <aside className={styles.fiche}>
          <p>FICHE VÉHICULE</p>
          <h2>{choisi.immatriculation}</h2>
          <p>{LIBELLES_TYPE[choisi.type] ?? choisi.type} · {choisi.actif ? 'Actif' : 'Inactif'}</p>
          <div className={styles.blocConducteur}>
            <strong>Conducteur associé</strong>
            <p>{conducteur(choisi) || 'Aucun conducteur'}</p>
          </div>
          <section className={styles.actionsFiche} aria-label="Actions du véhicule sélectionné">
            <h3>Actions</h3>
            <button type="button" className={styles.actionPrincipale} disabled={bloque}
              onClick={() => onAction('modifier', choisi)}>Modifier le véhicule</button>
            <button type="button" disabled={bloque}
              onClick={() => onAction(choisi.conducteurId == null ? 'associer' : 'dissocier', choisi)}>
              <Icon nom="profil" taille={18} />
              {choisi.conducteurId == null ? 'Associer un conducteur' : 'Dissocier le conducteur'}
            </button>
            <button type="button" className={styles.actionDanger} disabled={bloque}
              onClick={() => onAction('supprimer', choisi)}>Supprimer le véhicule</button>
          </section>
          <h3>Alertes liées</h3>
          {!alertesLiees.length && <p>{alertes ? 'Aucune alerte liée.' : 'Historique indisponible pour le moment.'}</p>}
          {alertesLiees.map((a) => (
            <p className={styles.alerteFiche} key={a.id}>
              <strong>Sortie {date(a.horodatageSortie)}</strong><br />
              {a.horodatageEntree ? `Retour en zone ${date(a.horodatageEntree)}` : 'Toujours hors zone'}
              {a.latitudeSortie != null && a.longitudeSortie != null && <><br />{a.latitudeSortie}, {a.longitudeSortie}</>}
            </p>
          ))}

        </aside>
      )}
    </div>
  )
}

function ModaleAction({ titre, enCours, onAnnuler, children }) {
  const fenetre = useRef(null)
  const id = useId()

  useEffect(() => {
    const dialogue = fenetre.current
    dialogue.showModal()
    return () => { if (dialogue.open) dialogue.close() }
  }, [])

  return (
    <dialog ref={fenetre} className={styles.modaleAction} aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault()
        if (!enCours) onAnnuler()
      }}>
      <div className={styles.contenuModale}>
        <h2 id={id}>{titre}</h2>
        {children}
      </div>
    </dialog>
  )
}

function FormulaireVehicule({ vehicule, flotteId, onAnnuler, onEnregistre }) {
  const [immatriculation, setImmatriculation] = useState(vehicule?.immatriculation ?? '')
  const [type, setType] = useState(vehicule?.type ?? 'VOITURE')
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState('')

  async function enregistrer(event) {
    event.preventDefault()
    if (enCours) return
    const nom = immatriculation.trim()
    if (!nom) {
      setErreur('Saisissez une immatriculation.')
      return
    }

    setEnCours(true)
    setErreur('')
    try {
      if (vehicule) {
        await modifierVehicule(vehicule.id, { immatriculation: nom, type })
      } else {
        await creerVehicule({ immatriculation: nom, type, flotteId })
      }
      onEnregistre(vehicule ? 'Le véhicule a été modifié.' : 'Le véhicule a été ajouté.')
    } catch (exception) {
      setErreur(messageErreur(exception))
      setEnCours(false)
    }
  }

  return (
    <ModaleAction titre={vehicule ? `Modifier ${vehicule.immatriculation}` : 'Ajouter un véhicule'}
      enCours={enCours} onAnnuler={onAnnuler}>
      <form className={styles.formulaire} onSubmit={enregistrer}>
        <label>
          Immatriculation
          <input required value={immatriculation} disabled={enCours}
            onChange={(event) => setImmatriculation(event.target.value)} />
        </label>
        <label>
          Type
          <select value={type} disabled={enCours} onChange={(event) => setType(event.target.value)}>
            {Object.entries(LIBELLES_TYPE).map(([valeur, libelle]) =>
              <option key={valeur} value={valeur}>{libelle}</option>)}
          </select>
        </label>
        <div className={styles.actions}>
          <button type="submit" className={styles.primaire} disabled={enCours}>{enCours ? 'Enregistrement…' : 'Enregistrer'}</button>
          <button type="button" onClick={onAnnuler} disabled={enCours}>Annuler</button>
        </div>
      </form>
      {erreur && <p className={styles.erreur} role="alert">{erreur}</p>}
    </ModaleAction>
  )
}

function FormulaireConducteur({ vehicule, onAnnuler, onAssocie }) {
  const [email, setEmail] = useState('')
  const [conducteur, setConducteur] = useState(null)
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState('')

  async function rechercher(event) {
    event.preventDefault()
    if (enCours || !email.trim()) return

    setEnCours(true)
    setErreur('')
    setConducteur(null)
    try {
      setConducteur(await rechercherConducteur(email.trim()))
    } catch (exception) {
      setErreur(messageErreur(exception))
    } finally {
      setEnCours(false)
    }
  }

  const disponible = conducteur?.actif === true && conducteur.vehiculeId == null

  async function associer() {
    if (!disponible || enCours) return
    setEnCours(true)
    setErreur('')
    try {
      await associerConducteur(vehicule.id, conducteur.id)
      onAssocie('Le conducteur a été associé.')
    } catch (exception) {
      setErreur(messageErreur(exception))
      setEnCours(false)
    }
  }

  return (
    <ModaleAction titre={`Associer un conducteur à ${vehicule.immatriculation}`}
      enCours={enCours} onAnnuler={onAnnuler}>
      <form className={styles.formulaire} onSubmit={rechercher}>
        <label>
          E-mail du conducteur
          <input type="email" required value={email} disabled={enCours}
            onChange={(event) => {
              setEmail(event.target.value)
              setConducteur(null)
              setErreur('')
            }} />
        </label>
        <div className={styles.actions}>
          <button type="submit" disabled={enCours}>Rechercher</button>
          <button type="button" onClick={onAnnuler} disabled={enCours}>Annuler</button>
        </div>
      </form>
      {conducteur && (
        <div className={styles.actions}>
          <p>
            <strong>{conducteur.prenom} {conducteur.nom}</strong>
            {' · '}
            {!conducteur.actif ? 'Compte inactif' : conducteur.vehiculeId != null
              ? 'Déjà affecté à un véhicule' : 'Disponible'}
          </p>
          <button type="button" className={styles.primaire}
            disabled={!disponible || enCours} onClick={associer}>Confirmer l’association</button>
        </div>
      )}
      {erreur && <p className={styles.erreur} role="alert">{erreur}</p>}
    </ModaleAction>
  )
}

function DissocierConducteur({ vehicule, onAnnuler, onDissocie }) {
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState('')

  async function confirmer() {
    if (enCours) return
    setEnCours(true)
    setErreur('')
    try {
      await dissocierConducteur(vehicule.id)
      onDissocie('Le conducteur a été dissocié.')
    } catch (exception) {
      setErreur(messageErreur(exception))
      setEnCours(false)
    }
  }

  return (
    <ConfirmDialog
      titre={`Dissocier le conducteur de ${vehicule.immatriculation} ?`}
      libelleConfirmer="Dissocier"
      onAnnuler={onAnnuler}
      onConfirmer={confirmer}
      chargement={enCours}
      erreur={erreur}
    >
      <p>Le véhicule passera à l’état Inactif. Le compte du conducteur sera conservé.</p>
    </ConfirmDialog>
  )
}



