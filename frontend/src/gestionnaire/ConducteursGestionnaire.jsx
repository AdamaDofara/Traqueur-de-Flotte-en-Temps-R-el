import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { messageErreur } from '../api/client.js'
import { rechercherConducteur } from '../api/users.js'
import { associerConducteur, dissocierConducteur, getVehiculesFlotte } from '../api/vehicules.js'
import { initiales, nomComplet } from '../auth/roles.js'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import { Chargement, ErreurBloc, EtatVide } from '../components/ui/Etats.jsx'
import styles from './VehiculesGestionnaire.module.css'

export default function ConducteursGestionnaire() {
  const { liste, rafraichirMenu } = useOutletContext()
  const [revision, setRevision] = useState(0)
  const [resultat, setResultat] = useState(null)
  const [email, setEmail] = useState('')
  const [conducteur, setConducteur] = useState(null)
  const [vehiculeId, setVehiculeId] = useState('')
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [cible, setCible] = useState(null)
  const flottes = liste?.flottes

  useEffect(() => {
    if (!flottes) return undefined
    let actif = true
    Promise.all(flottes.map(async (flotte) => {
      const vehicules = await getVehiculesFlotte(flotte.id)
      return vehicules.map((vehicule) => ({ flotte, vehicule }))
    })).then(
      (groupes) => { if (actif) setResultat({ revision, lignes: groupes.flat() }) },
      (cause) => { if (actif) setResultat({ revision, erreur: messageErreur(cause) }) },
    )
    return () => { actif = false }
  }, [flottes, revision])

  const actualiser = () => setRevision((n) => n + 1)
  const charges = resultat?.revision === revision
  const affectes = (resultat?.lignes ?? []).filter(({ vehicule }) => vehicule.conducteurId != null)
  const libres = (resultat?.lignes ?? []).filter(({ vehicule }) => vehicule.conducteurId == null)

  async function chercher(event) {
    event.preventDefault()
    if (enCours) return
    setEnCours(true)
    setErreur('')
    setConfirmation('')
    setConducteur(null)
    setVehiculeId('')
    try { setConducteur(await rechercherConducteur(email.trim())) }
    catch (cause) { setErreur(messageErreur(cause)) }
    finally { setEnCours(false) }
  }

  async function modifier(operation) {
    if (enCours) return
    setEnCours(true)
    setErreur('')
    setConfirmation('')
    try {
      if (operation === 'associer') {
        await associerConducteur(Number(vehiculeId), conducteur.id)
        setConducteur(null)
        setEmail('')
        setVehiculeId('')
      } else {
        await dissocierConducteur(cible.id)
        setCible(null)
        setConducteur(null)
        setVehiculeId('')
      }
      setConfirmation(operation === 'associer' ? 'Conducteur associé.' : 'Conducteur dissocié.')
      actualiser()
    } catch (cause) {
      setCible(null)
      setErreur(messageErreur(cause))
    } finally { setEnCours(false) }
  }

  return (
    <main className={styles.page}>
      <header className={styles.entete}>
        <div><p>Conducteurs associés aux véhicules de mes flottes</p><h1>Conducteurs</h1></div>
      </header>
      {confirmation && <p role="status">{confirmation}</p>}
      {erreur && <p role="alert">{erreur}</p>}
      <div className={styles.detailGrille}>
        {liste?.erreur ? <ErreurBloc message={messageErreur(liste.erreur)} onReessayer={rafraichirMenu} /> :
          !charges ? <Chargement texte="Chargement des conducteurs…" /> :
          resultat.erreur ? <ErreurBloc message={resultat.erreur} onReessayer={actualiser} /> :
          !affectes.length ? <EtatVide titre="Aucun conducteur associé" /> : (
            <div className={styles.tableau}>
              <table aria-label="Conducteurs associés">
                <thead><tr><th>Conducteur</th><th>Contact</th><th>Véhicule</th><th>Action</th></tr></thead>
                <tbody>
                  {affectes.map(({ flotte, vehicule }) => {
                    const identite = { prenom: vehicule.conducteurPrenom, nom: vehicule.conducteurNom }
                    return (
                      <tr key={vehicule.id}>
                        <th scope="row"><span className={styles.initiales}>{initiales(identite)}</span> {nomComplet(identite) || `Conducteur ${vehicule.conducteurId}`}</th>
                        <td>{vehicule.conducteurEmail ?? '—'}{vehicule.conducteurTelephone && <><br />{vehicule.conducteurTelephone}</>}</td>
                        <td>{vehicule.immatriculation}<br /><small>{flotte.nom}</small></td>
                        <td className={styles.actionsCellule}><button type="button" disabled={enCours} onClick={() => setCible(vehicule)}>Dissocier</button></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        <section className={styles.fiche}>
          <h2>Associer un conducteur</h2>
          <p>Recherchez son compte par e-mail, puis choisissez un véhicule sans conducteur.</p>
          <form className={styles.formulaire} onSubmit={chercher}>
            <label>E-mail du compte conducteur
              <input type="email" required value={email} onChange={(event) => {
                setEmail(event.target.value); setConducteur(null); setVehiculeId('')
              }} disabled={enCours} />
            </label>
            <button type="submit" disabled={enCours}>Rechercher</button>
          </form>
          {conducteur && (
            <div className={styles.blocConducteur}>
              <strong>{nomComplet(conducteur)}</strong>
              <p>{!conducteur.actif ? 'Compte désactivé' : conducteur.vehiculeId != null ? 'Conducteur déjà associé' : 'Compte conducteur · aucun véhicule'}</p>
              {conducteur.actif && conducteur.vehiculeId == null && (
                <div className={styles.formulaire}>
                  <label>Véhicule<select value={vehiculeId} disabled={enCours} onChange={(e) => setVehiculeId(e.target.value)}>
                    <option value="">{libres.length ? 'Choisir un véhicule' : 'Aucun véhicule disponible'}</option>
                    {libres.map(({ flotte, vehicule }) => <option key={vehicule.id} value={vehicule.id}>{vehicule.immatriculation} · {flotte.nom}</option>)}
                  </select></label>
                  <button type="button" disabled={!vehiculeId || enCours} onClick={() => modifier('associer')}>Associer au véhicule</button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
      {cible && (
        <ConfirmDialog titre="Dissocier le conducteur" libelleConfirmer="Dissocier"
          chargement={enCours} onAnnuler={() => setCible(null)} onConfirmer={() => modifier('dissocier')}>
          Dissocier le conducteur du véhicule {cible.immatriculation} ?
        </ConfirmDialog>      )}
    </main>
  )
}

