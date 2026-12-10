import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { messageErreur } from '../api/client.js'
import { getFlottes } from '../api/flottes.js'
import { getVehiculesFlotte } from '../api/vehicules.js'
import { Chargement, ErreurBloc, EtatVide } from '../components/ui/Etats.jsx'
import styles from './VehiculesGestionnaire.module.css'

async function listerAffectations() {
  // GET /flottes limite déjà le résultat aux flottes du gestionnaire connecté.
  const flottes = await getFlottes()
  const parFlotte = await Promise.all(flottes.map(async (flotte) => {
    const vehicules = await getVehiculesFlotte(flotte.id)
    return vehicules
      .filter((vehicule) => vehicule.conducteurId != null)
      .map((vehicule) => ({ flotte, vehicule }))
  }))
  return { flottes, affectations: parFlotte.flat() }
}

export default function ConducteursGestionnaire() {
  const [tentative, setTentative] = useState(0)
  const [resultat, setResultat] = useState(null)
  const [flotteId, setFlotteId] = useState('')

  useEffect(() => {
    let actif = true
    listerAffectations().then(
      ({ flottes, affectations }) => {
        if (actif) setResultat({ tentative, flottes, affectations })
      },
      (erreur) => {
        if (actif) setResultat({ tentative, erreur: messageErreur(erreur) })
      },
    )
    return () => { actif = false }
  }, [tentative])

  const chargement = resultat?.tentative !== tentative
  const flottes = resultat?.flottes ?? []
  const filtre = flottes.some((flotte) => String(flotte.id) === flotteId) ? flotteId : ''
  const visibles = (resultat?.affectations ?? []).filter(({ flotte }) =>
    !filtre || String(flotte.id) === filtre,
  )
  const actualiser = () => setTentative((valeur) => valeur + 1)

  return (
    <main className={styles.page}>
      <header className={styles.entete}>
        <div>
          <h1>Conducteurs</h1>
          <p>Conducteurs affectés aux véhicules de vos flottes</p>
        </div>
        <button type="button" disabled={chargement} onClick={actualiser}>Actualiser</button>
      </header>

      {flottes.length > 1 && (
        <div className={styles.filtresConducteurs}>
          <label>
            Flotte
            <select value={filtre} onChange={(event) => setFlotteId(event.target.value)}>
              <option value="">Toutes les flottes</option>
              {flottes.map((flotte) => <option key={flotte.id} value={flotte.id}>{flotte.nom}</option>)}
            </select>
          </label>
        </div>
      )}
      {chargement ? (
        <Chargement texte="Chargement des conducteurs…" />
      ) : resultat.erreur ? (
        <ErreurBloc message={resultat.erreur} onReessayer={actualiser} />
      ) : visibles.length === 0 ? (
        <EtatVide titre={filtre ? 'Aucun conducteur affecté dans cette flotte' : 'Aucun conducteur affecté'}>
          Associez un conducteur depuis la page Véhicules d’une flotte.
        </EtatVide>
      ) : (
        <div className={styles.tableau}>
          <table aria-label="Conducteurs affectés">
            <thead>
              <tr>
                <th scope="col">Conducteur</th>
                <th scope="col">Véhicule</th>
                <th scope="col">Flotte</th>
                <th scope="col">Affectation</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map(({ flotte, vehicule }) => {
                const nom = [vehicule.conducteurPrenom, vehicule.conducteurNom]
                  .filter(Boolean).join(' ')
                return (
                  <tr key={vehicule.id}>
                    <th scope="row">{nom || `Conducteur n° ${vehicule.conducteurId}`}</th>
                    <td>{vehicule.immatriculation}</td>
                    <td>{flotte.nom}</td>
                    <td>
                      <Link to={`/gestion/vehicules/${flotte.id}`}>
                        Gérer l’affectation de {vehicule.immatriculation}
                      </Link>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  )
}

