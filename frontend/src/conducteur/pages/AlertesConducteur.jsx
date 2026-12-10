import { useMemo, useState } from 'react'
import { lireDateUtc } from '../../api/alertes.js'
import Icon from '../../components/Icon.jsx'
import StatusChip from '../../components/StatusChip.jsx'
import { Chargement, ErreurBloc, EtatVide } from '../../components/ui/Etats.jsx'
import { formaterCoordonnees, formaterDuree, formaterHeure, formaterJour } from '../../utils/format.js'
import { useMaintenant } from '../../utils/useMaintenant.js'
import { useEspaceConducteur } from '../contexte.js'
import EnTetePage from '../EnTetePage.jsx'
import styles from './AlertesConducteur.module.css'

const PAR_PAGE = 10

function LigneAlerte({ alerte, immatriculation, maintenant }) {
  const sortie = lireDateUtc(alerte.horodatageSortie)
  const entree = lireDateUtc(alerte.horodatageEntree)
  const enCours = !entree

  return (
    <tr className={enCours ? styles.ligneEnCours : undefined}>
      <td>
        <span className={styles.heure}>{formaterHeure(sortie)}</span>
        <span className={styles.jour}>{formaterJour(sortie)}</span>
      </td>
      <td>
        {enCours ? (
          <StatusChip statut="en-cours" taille="petite" />
        ) : (
          <>
            <span className={styles.heure}>{formaterHeure(entree)}</span>
            {formaterJour(entree) !== formaterJour(sortie) && <span className={styles.jour}>{formaterJour(entree)}</span>}
          </>
        )}
      </td>
      <td>
        {enCours ? (
          <span className={styles.dureeEnCours}>depuis {formaterDuree(maintenant - sortie)}</span>
        ) : (
          formaterDuree(entree - sortie)
        )}
      </td>
      <td className="mono">{immatriculation ?? `Véhicule n° ${alerte.vehiculeId}`}</td>
      <td className={`mono ${styles.position}`}>{formaterCoordonnees(alerte.latitudeSortie, alerte.longitudeSortie)}</td>
    </tr>
  )
}

export default function AlertesConducteur() {
  const { alertes, chargement, erreurAlertes, rechargerAlertes, vehicule } = useEspaceConducteur()
  const [actualisation, setActualisation] = useState(false)
  const [page, setPage] = useState(0)
  const maintenant = useMaintenant(1000)

  // Du plus récent au plus ancien (le back trie déjà ; on ne dépend pas de cet ordre).
  const triees = useMemo(
    () => [...alertes].sort((a, b) => lireDateUtc(b.horodatageSortie) - lireDateUtc(a.horodatageSortie) || b.id - a.id),
    [alertes],
  )
  const nbPages = Math.max(1, Math.ceil(triees.length / PAR_PAGE))
  const pageCourante = Math.min(page, nbPages - 1)
  const debut = pageCourante * PAR_PAGE
  const visibles = triees.slice(debut, debut + PAR_PAGE)

  async function actualiser() {
    setActualisation(true)
    await rechargerAlertes()
    setActualisation(false)
  }

  // Les alertes peuvent concerner un ancien véhicule : l'immatriculation n'est connue que pour le sien.
  const immatriculationDe = (alerte) => (vehicule && alerte.vehiculeId === vehicule.id ? vehicule.immatriculation : null)

  let contenu
  if (chargement) {
    contenu = <Chargement texte="Chargement de vos alertes…" />
  } else if (erreurAlertes && alertes.length === 0) {
    contenu = <ErreurBloc titre="Historique indisponible" message={erreurAlertes} onReessayer={actualiser} />
  } else if (alertes.length === 0) {
    contenu = (
      <EtatVide icone="valide" titre="Aucune alerte">
        Vous n’êtes jamais sorti de la zone autorisée. Chaque sortie apparaîtra ici avec son heure de retour.
      </EtatVide>
    )
  } else {
    contenu = (
      <section className={styles.carte}>
        <div className={styles.defilement}>
          <table className={styles.tableau}>
            <caption className="sr-only">Mes sorties de zone, de la plus récente à la plus ancienne</caption>
            <thead>
              <tr>
                <th scope="col">Sortie de zone</th>
                <th scope="col">Retour en zone</th>
                <th scope="col">Durée</th>
                <th scope="col">Véhicule</th>
                <th scope="col">Position de sortie</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((alerte) => (
                <LigneAlerte
                  key={alerte.id}
                  alerte={alerte}
                  immatriculation={immatriculationDe(alerte)}
                  maintenant={maintenant}
                />
              ))}
            </tbody>
          </table>
        </div>
        <footer className={styles.pagination}>
          <p>
            {debut + 1} – {debut + visibles.length} sur {triees.length}
          </p>
          <div className={styles.boutonsPage}>
            <button type="button" onClick={() => setPage(pageCourante - 1)} disabled={pageCourante === 0}>
              Précédent
            </button>
            <button type="button" onClick={() => setPage(pageCourante + 1)} disabled={pageCourante >= nbPages - 1}>
              Suivant
            </button>
          </div>
        </footer>
      </section>
    )
  }

  return (
    <>
      <EnTetePage surtitre="Mes sorties de zone · de la plus récente à la plus ancienne" titre="Mes alertes">
        {alertes.length > 0 && (
          <p className={styles.total}>
            <strong>{alertes.length}</strong> alerte{alertes.length > 1 ? 's' : ''}
          </p>
        )}
        <button
          type="button"
          className={styles.actualiser}
          onClick={actualiser}
          disabled={actualisation}
          aria-label="Actualiser l’historique"
        >
          <Icon nom="recharger" taille={20} className={actualisation ? styles.tourne : undefined} />
        </button>
      </EnTetePage>
      {erreurAlertes && alertes.length > 0 && (
        <p className={styles.avertissement} role="alert">
          Actualisation impossible : {erreurAlertes}
        </p>
      )}
      {contenu}
    </>
  )
}
